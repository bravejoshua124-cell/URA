from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import re
from typing import BinaryIO
import uuid

from app.core.errors import StorageIntegrityError, VaultSecurityError

SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
SAFE_FILENAME_CHARS_RE = re.compile(r"[^A-Za-z0-9._-]+")
CHUNK_SIZE = 1024 * 1024  # 1 MiB


@dataclass(frozen=True)
class StoredBlobInfo:
    sha256_hash: str
    vault_relative_path: str
    file_size_bytes: int
    existed_on_disk: bool


class LocalVaultStorage:
    """Private content-addressed file vault enforcing SHA-256 immutability and traversal safety."""

    def __init__(self, vault_root: Path, max_upload_bytes: int = 104_857_600) -> None:
        self.vault_root = Path(vault_root).expanduser().resolve()
        self.max_upload_bytes = max_upload_bytes
        self.blobs_dir = self.vault_root / "blobs"
        self.derived_dir = self.vault_root / "derived"
        self.exports_dir = self.vault_root / "exports"
        self.tmp_dir = self.vault_root / "tmp"

    def ensure_initialized(self) -> None:
        for directory in (self.vault_root, self.blobs_dir, self.derived_dir, self.exports_dir, self.tmp_dir):
            directory.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def validate_sha256(digest: str) -> str:
        clean = digest.strip().lower()
        if not SHA256_RE.match(clean):
            raise VaultSecurityError("INVALID_SHA256", "Expected a 64-character lowercase hex SHA-256 digest.")
        return clean

    @staticmethod
    def sanitize_download_filename(raw_filename: str | None) -> str:
        base = Path(raw_filename or "document.bin").name
        cleaned = SAFE_FILENAME_CHARS_RE.sub("_", base).strip("._")
        return cleaned or "document.bin"

    def build_relative_blob_path(self, sha256_hash: str) -> str:
        clean = self.validate_sha256(sha256_hash)
        return f"blobs/{clean[:2]}/{clean}.bin"

    def resolve_blob_path(self, vault_relative_path: str) -> Path:
        if not vault_relative_path or "\x00" in vault_relative_path:
            raise VaultSecurityError("UNSAFE_VAULT_PATH", "Vault path contains forbidden null or empty characters.")
        rel = Path(vault_relative_path)
        if rel.is_absolute() or ".." in rel.parts:
            raise VaultSecurityError("PATH_TRAVERSAL_BLOCKED", "Vault path traversal attempt blocked.")
        if len(rel.parts) != 3 or rel.parts[0] != "blobs":
            raise VaultSecurityError("UNSAFE_VAULT_PATH", "Vault path must reside directly under blobs/<prefix>/<hash>.bin.")
        candidate = (self.vault_root / rel).resolve()
        blobs_root = self.blobs_dir.resolve()
        if not candidate.is_relative_to(blobs_root):
            raise VaultSecurityError("PATH_TRAVERSAL_BLOCKED", "Resolved vault path escapes vault root.")
        return candidate

    def compute_stream_sha256_file(self, path: Path) -> str:
        hasher = hashlib.sha256()
        with path.open("rb") as fh:
            while chunk := fh.read(CHUNK_SIZE):
                hasher.update(chunk)
        return hasher.hexdigest()

    def store_stream(self, stream: BinaryIO) -> StoredBlobInfo:
        """Streams untrusted bytes to tmp/, hashes, and atomically promotes to content-addressed blobs/."""
        self.ensure_initialized()
        tmp_path = self.tmp_dir / f"stage-{uuid.uuid4().hex}.part"
        hasher = hashlib.sha256()
        total_bytes = 0

        try:
            with tmp_path.open("wb") as out_fh:
                while chunk := stream.read(CHUNK_SIZE):
                    total_bytes += len(chunk)
                    if total_bytes > self.max_upload_bytes:
                        raise VaultSecurityError(
                            "UPLOAD_TOO_LARGE",
                            f"Uploaded file exceeds maximum allowed size of {self.max_upload_bytes} bytes.",
                            {"max_upload_bytes": self.max_upload_bytes},
                        )
                    hasher.update(chunk)
                    out_fh.write(chunk)
                out_fh.flush()
                os.fsync(out_fh.fileno())

            if total_bytes == 0:
                raise VaultSecurityError("EMPTY_UPLOAD", "Uploaded file is empty (0 bytes).")

            sha256_hex = hasher.hexdigest()
            rel_path = self.build_relative_blob_path(sha256_hex)
            target_path = self.resolve_blob_path(rel_path)
            target_path.parent.mkdir(parents=True, exist_ok=True)

            if target_path.exists():
                existing_hash = self.compute_stream_sha256_file(target_path)
                if existing_hash != sha256_hex:
                    raise StorageIntegrityError(
                        "VAULT_CORRUPTION_DETECTED",
                        "Existing blob at target SHA-256 path failed hash integrity verification.",
                        {"vault_relative_path": rel_path},
                    )
                return StoredBlobInfo(
                    sha256_hash=sha256_hex,
                    vault_relative_path=rel_path,
                    file_size_bytes=total_bytes,
                    existed_on_disk=True,
                )

            os.replace(tmp_path, target_path)
            try:
                os.chmod(target_path, 0o444)
            except OSError:
                pass

            return StoredBlobInfo(
                sha256_hash=sha256_hex,
                vault_relative_path=rel_path,
                file_size_bytes=total_bytes,
                existed_on_disk=False,
            )
        finally:
            if tmp_path.exists():
                try:
                    tmp_path.unlink()
                except OSError:
                    pass

    def verify_blob(self, vault_relative_path: str, expected_sha256: str) -> Path:
        expected = self.validate_sha256(expected_sha256)
        blob_path = self.resolve_blob_path(vault_relative_path)
        if not blob_path.exists() or not blob_path.is_file():
            raise StorageIntegrityError(
                "VAULT_BLOB_MISSING",
                "Referenced document blob does not exist in local vault.",
                {"vault_relative_path": vault_relative_path},
            )
        actual_hash = self.compute_stream_sha256_file(blob_path)
        if actual_hash != expected:
            raise StorageIntegrityError(
                "VAULT_HASH_MISMATCH",
                "Stored vault file failed SHA-256 verification.",
                {"expected_sha256": expected, "actual_sha256": actual_hash},
            )
        return blob_path

    def rollback_new_blob(self, vault_relative_path: str) -> None:
        """Removes a newly written unreferenced blob when a surrounding DB transaction fails."""
        try:
            blob_path = self.resolve_blob_path(vault_relative_path)
            if blob_path.exists():
                try:
                    os.chmod(blob_path, 0o644)
                except OSError:
                    pass
                blob_path.unlink()
        except Exception:
            pass

    def inspect_stats(self) -> dict[str, int | str | bool]:
        self.ensure_initialized()
        blob_count = 0
        total_bytes = 0
        for item in self.blobs_dir.rglob("*.bin"):
            if item.is_file():
                blob_count += 1
                total_bytes += item.stat().st_size
        return {
            "vault_root": str(self.vault_root),
            "writable": os.access(self.vault_root, os.W_OK),
            "blob_count": blob_count,
            "total_bytes": total_bytes,
        }
