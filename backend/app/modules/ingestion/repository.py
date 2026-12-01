from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.cases.models import AuditCase
from app.modules.ingestion.models import (
    DocumentLocation,
    ExtractedField,
    IngestionJob,
    ManualOverride,
    SourceDocument,
    ValidationIssue,
)


class IngestionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_case(self, case_id: UUID) -> AuditCase | None:
        return self.db.get(AuditCase, case_id)

    def get_document(self, document_id: UUID) -> SourceDocument | None:
        return self.db.get(SourceDocument, document_id)

    def get_document_by_case_hash(self, case_id: UUID, sha256_hash: str) -> SourceDocument | None:
        stmt = select(SourceDocument).where(
            SourceDocument.audit_case_id == case_id,
            SourceDocument.sha256_hash == sha256_hash,
        )
        return self.db.scalar(stmt)

    def list_documents(self, case_id: UUID | None = None) -> list[SourceDocument]:
        stmt = select(SourceDocument).order_by(SourceDocument.ingested_at.desc())
        if case_id is not None:
            stmt = stmt.where(SourceDocument.audit_case_id == case_id)
        return list(self.db.scalars(stmt).all())

    def get_latest_job(self, document_id: UUID) -> IngestionJob | None:
        stmt = (
            select(IngestionJob)
            .where(IngestionJob.source_document_id == document_id)
            .order_by(IngestionJob.started_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def list_jobs(self, document_id: UUID) -> list[IngestionJob]:
        stmt = (
            select(IngestionJob)
            .where(IngestionJob.source_document_id == document_id)
            .order_by(IngestionJob.started_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_locations(self, document_id: UUID) -> list[DocumentLocation]:
        stmt = select(DocumentLocation).where(DocumentLocation.source_document_id == document_id)
        return list(self.db.scalars(stmt).all())

    def list_extracted_fields(self, document_id: UUID) -> list[ExtractedField]:
        stmt = select(ExtractedField).where(ExtractedField.source_document_id == document_id)
        return list(self.db.scalars(stmt).all())

    def list_validation_issues(self, document_id: UUID) -> list[ValidationIssue]:
        stmt = (
            select(ValidationIssue)
            .where(ValidationIssue.source_document_id == document_id)
            .order_by(ValidationIssue.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def get_extracted_field(self, field_id: UUID) -> ExtractedField | None:
        return self.db.get(ExtractedField, field_id)

    def get_active_override(self, field_id: UUID) -> ManualOverride | None:
        stmt = select(ManualOverride).where(
            ManualOverride.extracted_field_id == field_id,
            ManualOverride.is_active.is_(True),
        )
        return self.db.scalar(stmt)

    def list_active_overrides_for_document(self, field_ids: list[UUID]) -> dict[UUID, ManualOverride]:
        if not field_ids:
            return {}
        stmt = select(ManualOverride).where(
            ManualOverride.extracted_field_id.in_(field_ids),
            ManualOverride.is_active.is_(True),
        )
        return {ov.extracted_field_id: ov for ov in self.db.scalars(stmt).all()}
