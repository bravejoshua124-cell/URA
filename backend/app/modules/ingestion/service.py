from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import BinaryIO
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import NotFoundError
from app.modules.ingestion.models import (
    DocumentLocation,
    ExtractedField,
    IngestionJob,
    ManualOverride,
    SourceDocument,
    ValidationIssue,
)
from app.modules.ingestion.repository import IngestionRepository
from app.modules.ingestion.schemas import (
    DocumentDetailRead,
    DocumentLocationRead,
    DocumentUploadResult,
    ExtractedFieldRead,
    IngestionJobRead,
    ManualOverrideCreate,
    ManualOverrideRead,
    ProvenanceFieldCreate,
    SourceDocumentRead,
    ValidationIssueRead,
)
from app.modules.vault.storage import LocalVaultStorage


class IngestionService:
    def __init__(self, db: Session, vault: LocalVaultStorage | None = None) -> None:
        self.db = db
        self.repo = IngestionRepository(db)
        if vault is None:
            settings = get_settings()
            vault = LocalVaultStorage(settings.ura_vault_root, settings.max_upload_bytes)
        self.vault = vault

    def upload_document(
        self,
        case_id: UUID,
        filename: str,
        mime_type: str,
        stream: BinaryIO,
        document_category: str = "UNCLASSIFIED",
        source_origin_note: str | None = None,
    ) -> DocumentUploadResult:
        audit_case = self.repo.get_case(case_id)
        if not audit_case:
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")

        blob = self.vault.store_stream(stream)
        existing = self.repo.get_document_by_case_hash(case_id, blob.sha256_hash)
        if existing is not None:
            latest_job = self.repo.get_latest_job(existing.id)
            return DocumentUploadResult(
                duplicate_detected=True,
                message=(
                    f"Duplicate file content detected (SHA-256 {blob.sha256_hash[:12]}...). "
                    "Existing source document preserved without overwriting."
                ),
                document=self._to_doc_read(existing, latest_job),
            )

        now_utc = datetime.now(timezone.utc)
        try:
            doc = SourceDocument(
                audit_case_id=case_id,
                original_filename=Path(filename or "uploaded_document").name,
                mime_type=mime_type or "application/octet-stream",
                file_size_bytes=blob.file_size_bytes,
                sha256_hash=blob.sha256_hash,
                vault_relative_path=blob.vault_relative_path,
                document_category=document_category,
                classification_confidence=Decimal("1.0000") if document_category != "UNCLASSIFIED" else None,
                source_origin_note=source_origin_note,
                ingested_at=now_utc,
            )
            self.db.add(doc)
            self.db.flush()

            job = IngestionJob(
                source_document_id=doc.id,
                parser_name="phase1_registration",
                parser_version="0.1.0",
                ai_assist_used=False,
                ai_provider_label="NONE",
                job_status="QUEUED",
                rows_total=1,
                rows_valid=1,
                rows_flagged=0,
                started_at=now_utc,
                completed_at=now_utc,
            )
            self.db.add(job)
            self.db.flush()

            location = DocumentLocation(
                source_document_id=doc.id,
                locator_type="TEXT_SPAN",
                raw_excerpt=f"Registered file: {doc.original_filename} ({doc.file_size_bytes} bytes)",
            )
            self.db.add(location)
            self.db.flush()

            raw_meta_field = ExtractedField(
                ingestion_job_id=job.id,
                source_document_id=doc.id,
                document_location_id=location.id,
                target_domain="SOURCE_REGISTRATION",
                target_record_id=doc.id,
                field_key="source.original_filename",
                raw_string_value=doc.original_filename,
                lineage_stage="RAW",
                extraction_method="DETERMINISTIC_CELL",
                extraction_confidence=Decimal("1.0000"),
            )
            self.db.add(raw_meta_field)

            self.db.commit()
            self.db.refresh(doc)
            self.db.refresh(job)
            return DocumentUploadResult(
                duplicate_detected=False,
                message="Source document stored in private SHA-256 vault and registered for provenance.",
                document=self._to_doc_read(doc, job),
            )
        except Exception:
            self.db.rollback()
            if not blob.existed_on_disk:
                self.vault.rollback_new_blob(blob.vault_relative_path)
            raise

    def list_documents(self, case_id: UUID | None = None) -> list[SourceDocumentRead]:
        if case_id is not None and not self.repo.get_case(case_id):
            raise NotFoundError("AUDIT_CASE_NOT_FOUND", f"Audit case '{case_id}' not found.")
        docs = self.repo.list_documents(case_id=case_id)
        return [self._to_doc_read(d, self.repo.get_latest_job(d.id)) for d in docs]

    def get_document_detail(self, document_id: UUID) -> DocumentDetailRead:
        doc = self.repo.get_document(document_id)
        if not doc:
            raise NotFoundError("SOURCE_DOCUMENT_NOT_FOUND", f"Source document '{document_id}' not found.")

        integrity_ok = True
        try:
            self.vault.verify_blob(doc.vault_relative_path, doc.sha256_hash)
        except Exception:
            integrity_ok = False

        jobs = self.repo.list_jobs(document_id)
        locations = self.repo.list_locations(document_id)
        loc_map = {loc.id: loc for loc in locations}
        fields = self.repo.list_extracted_fields(document_id)
        active_overrides = self.repo.list_active_overrides_for_document([f.id for f in fields])
        issues = self.repo.list_validation_issues(document_id)

        field_reads: list[ExtractedFieldRead] = []
        for f in fields:
            ov = active_overrides.get(f.id)
            loc = loc_map.get(f.document_location_id)
            field_reads.append(
                ExtractedFieldRead(
                    id=f.id,
                    ingestion_job_id=f.ingestion_job_id,
                    source_document_id=f.source_document_id,
                    document_location_id=f.document_location_id,
                    target_domain=f.target_domain,
                    target_record_id=f.target_record_id,
                    field_key=f.field_key,
                    raw_string_value=f.raw_string_value,
                    parsed_decimal_value=f.parsed_decimal_value,
                    parsed_date_value=f.parsed_date_value,
                    lineage_stage=f.lineage_stage,
                    extraction_method=f.extraction_method,
                    extraction_confidence=f.extraction_confidence,
                    location=DocumentLocationRead.model_validate(loc) if loc else None,
                    active_override=ManualOverrideRead.model_validate(ov) if ov else None,
                    effective_value_text=ov.new_value_text if ov else f.raw_string_value,
                )
            )

        return DocumentDetailRead(
            document=self._to_doc_read(doc, jobs[0] if jobs else None),
            vault_integrity_ok=integrity_ok,
            ingestion_jobs=[IngestionJobRead.model_validate(j) for j in jobs],
            locations=[DocumentLocationRead.model_validate(loc) for loc in locations],
            extracted_fields=field_reads,
            validation_issues=[ValidationIssueRead.model_validate(vi) for vi in issues],
        )

    def resolve_document_for_download(self, document_id: UUID) -> tuple[SourceDocument, Path, str]:
        doc = self.repo.get_document(document_id)
        if not doc:
            raise NotFoundError("SOURCE_DOCUMENT_NOT_FOUND", f"Source document '{document_id}' not found.")
        blob_path = self.vault.verify_blob(doc.vault_relative_path, doc.sha256_hash)
        safe_name = self.vault.sanitize_download_filename(doc.original_filename)
        return doc, blob_path, safe_name

    def record_provenance_field(self, document_id: UUID, payload: ProvenanceFieldCreate) -> ExtractedFieldRead:
        doc = self.repo.get_document(document_id)
        if not doc:
            raise NotFoundError("SOURCE_DOCUMENT_NOT_FOUND", f"Source document '{document_id}' not found.")
        latest_job = self.repo.get_latest_job(document_id)
        if not latest_job:
            raise NotFoundError("INGESTION_JOB_NOT_FOUND", f"No ingestion job found for document '{document_id}'.")

        loc = DocumentLocation(
            source_document_id=doc.id,
            locator_type=payload.locator_type,
            sheet_name=payload.sheet_name,
            page_number=payload.page_number,
            row_index=payload.row_index,
            column_name=payload.column_name,
            cell_ref=payload.cell_ref,
            bbox_json=payload.bbox_json,
            raw_excerpt=payload.raw_excerpt,
        )
        self.db.add(loc)
        self.db.flush()

        field = ExtractedField(
            ingestion_job_id=latest_job.id,
            source_document_id=doc.id,
            document_location_id=loc.id,
            target_domain=payload.target_domain,
            field_key=payload.field_key,
            raw_string_value=payload.raw_string_value,
            parsed_decimal_value=payload.parsed_decimal_value,
            parsed_date_value=payload.parsed_date_value,
            lineage_stage=payload.lineage_stage,
            extraction_method=payload.extraction_method,
            extraction_confidence=payload.extraction_confidence,
        )
        self.db.add(field)
        self.db.flush()

        if payload.validation_issue_code and payload.validation_message:
            issue = ValidationIssue(
                audit_case_id=doc.audit_case_id,
                source_document_id=doc.id,
                extracted_field_id=field.id,
                issue_code=payload.validation_issue_code,
                severity=payload.validation_severity,
                message=payload.validation_message,
            )
            self.db.add(issue)

        self.db.commit()
        self.db.refresh(loc)
        self.db.refresh(field)
        return ExtractedFieldRead(
            id=field.id,
            ingestion_job_id=field.ingestion_job_id,
            source_document_id=field.source_document_id,
            document_location_id=field.document_location_id,
            target_domain=field.target_domain,
            target_record_id=field.target_record_id,
            field_key=field.field_key,
            raw_string_value=field.raw_string_value,
            parsed_decimal_value=field.parsed_decimal_value,
            parsed_date_value=field.parsed_date_value,
            lineage_stage=field.lineage_stage,
            extraction_method=field.extraction_method,
            extraction_confidence=field.extraction_confidence,
            location=DocumentLocationRead.model_validate(loc),
            active_override=None,
            effective_value_text=field.raw_string_value,
        )

    def create_manual_override(self, field_id: UUID, payload: ManualOverrideCreate) -> ManualOverride:
        field = self.repo.get_extracted_field(field_id)
        if not field:
            raise NotFoundError("EXTRACTED_FIELD_NOT_FOUND", f"Extracted field '{field_id}' not found.")
        doc = self.repo.get_document(field.source_document_id)
        assert doc is not None

        if payload.supporting_document_id and not self.repo.get_document(payload.supporting_document_id):
            raise NotFoundError(
                "SUPPORTING_DOCUMENT_NOT_FOUND",
                f"Supporting document '{payload.supporting_document_id}' not found.",
            )

        prior = self.repo.get_active_override(field_id)
        previous_text = prior.new_value_text if prior else field.raw_string_value
        if prior is not None:
            prior.is_active = False
            self.db.flush()

        override = ManualOverride(
            audit_case_id=doc.audit_case_id,
            extracted_field_id=field.id,
            supporting_document_id=payload.supporting_document_id,
            override_reason=payload.override_reason.strip(),
            previous_value_text=previous_text,
            new_value_text=payload.new_value_text,
            new_decimal_value=payload.new_decimal_value,
            new_date_value=payload.new_date_value,
            is_active=True,
        )
        self.db.add(override)
        self.db.commit()
        self.db.refresh(override)
        return override

    @staticmethod
    def _to_doc_read(doc: SourceDocument, latest_job: IngestionJob | None) -> SourceDocumentRead:
        return SourceDocumentRead(
            id=doc.id,
            audit_case_id=doc.audit_case_id,
            original_filename=doc.original_filename,
            mime_type=doc.mime_type,
            file_size_bytes=doc.file_size_bytes,
            sha256_hash=doc.sha256_hash,
            vault_relative_path=doc.vault_relative_path,
            document_category=doc.document_category,
            classification_confidence=doc.classification_confidence,
            source_origin_note=doc.source_origin_note,
            ingested_at=doc.ingested_at,
            is_archived=doc.is_archived,
            archived_at=doc.archived_at,
            latest_job=IngestionJobRead.model_validate(latest_job) if latest_job else None,
        )
