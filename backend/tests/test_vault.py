import hashlib
import io
import os
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest

from app.core.database import get_session_factory
from app.core.errors import StorageIntegrityError, VaultSecurityError
from app.modules.cases.models import AuditCase, Taxpayer
from app.modules.ingestion.service import IngestionService
from app.modules.vault.storage import LocalVaultStorage


class FailingAfterChunkStream:
    """Simulates a dropped upload stream before completion."""

    def __init__(self) -> None:
        self.calls = 0

    def read(self, _size: int = -1) -> bytes:
        self.calls += 1
        if self.calls == 1:
            return b"partial-uncommitted-payload"
        raise IOError("Simulated stream interruption")


def test_vault_content_addressing_traversal_and_sanitization(vault_dir: Path) -> None:
    vault = LocalVaultStorage(vault_dir, max_upload_bytes=1024 * 1024)
    payload = b"URA VAT Webform Return 2024 Q1"
    expected_sha = hashlib.sha256(payload).hexdigest()

    stored = vault.store_stream(io.BytesIO(payload))
    assert stored.sha256_hash == expected_sha
    assert stored.vault_relative_path == f"blobs/{expected_sha[:2]}/{expected_sha}.bin"
    assert stored.existed_on_disk is False

    # Duplicate bytes do not overwrite or create new files
    stored_dup = vault.store_stream(io.BytesIO(payload))
    assert stored_dup.existed_on_disk is True
    assert stored_dup.sha256_hash == expected_sha

    # Untrusted filenames are sanitized only for download headers, never storage paths
    assert vault.sanitize_download_filename("../../etc/passwd") == "passwd"
    assert vault.sanitize_download_filename("my bad:file?name*.xlsx") == "my_bad_file_name_.xlsx"

    # Path traversal blocked
    for bad_path in ("../etc/passwd", "/etc/passwd", "blobs/ab/../../secret.bin", "derived/xx/abc.bin", "blobs/\x00"):
        with pytest.raises(VaultSecurityError):
            vault.resolve_blob_path(bad_path)

    # Empty upload rejected cleanly without leftover tmp files
    with pytest.raises(VaultSecurityError) as exc_info:
        vault.store_stream(io.BytesIO(b""))
    assert exc_info.value.code == "EMPTY_UPLOAD"
    assert list((vault_dir / "tmp").iterdir()) == []


def test_vault_interrupted_stream_leaves_no_artifacts(vault_dir: Path) -> None:
    vault = LocalVaultStorage(vault_dir)
    with pytest.raises(IOError):
        vault.store_stream(FailingAfterChunkStream())
    assert list((vault_dir / "tmp").iterdir()) == []
    assert list((vault_dir / "blobs").rglob("*.bin")) == []


def test_vault_tamper_detection_and_db_rollback_cleanup(vault_dir: Path) -> None:
    vault = LocalVaultStorage(vault_dir)
    payload = b"Authentic original bytes"
    stored = vault.store_stream(io.BytesIO(payload))
    blob_path = vault.resolve_blob_path(stored.vault_relative_path)

    os.chmod(blob_path, 0o644)
    blob_path.write_bytes(b"Tampered bytes")

    with pytest.raises(StorageIntegrityError) as exc_info:
        vault.verify_blob(stored.vault_relative_path, stored.sha256_hash)
    assert exc_info.value.code == "VAULT_HASH_MISMATCH"

    # Verify DB failure rolls back newly written blob cleanly
    SessionLocal = get_session_factory()
    with SessionLocal() as db:
        taxpayer = Taxpayer(tin="1000000999", legal_name="Rollback Test Ltd", entity_type="COMPANY")
        db.add(taxpayer)
        db.flush()
        case = AuditCase(
            taxpayer_id=taxpayer.id,
            case_reference="URA-TEST-RB-01",
            title="Rollback Check",
            base_currency="UGX",
            status="OPEN",
        )
        db.add(case)
        db.commit()

        service = IngestionService(db, vault=LocalVaultStorage(vault_dir))
        fresh_bytes = b"Fresh transaction payload for rollback"
        fresh_sha = hashlib.sha256(fresh_bytes).hexdigest()

        with patch.object(db, "commit", side_effect=RuntimeError("Simulated DB commit failure")):
            with pytest.raises(RuntimeError):
                service.upload_document(
                    case_id=case.id,
                    filename="rollback.csv",
                    mime_type="text/csv",
                    stream=io.BytesIO(fresh_bytes),
                )

        assert not (vault_dir / "blobs" / fresh_sha[:2] / f"{fresh_sha}.bin").exists()


def test_vault_not_served_as_static_directory(client: TestClient) -> None:
    resp = client.get("/blobs/00/test.bin")
    assert resp.status_code == 404
    status_resp = client.get("/api/vault/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["static_serving_enabled"] is False
