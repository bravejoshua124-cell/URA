from datetime import date, datetime, timezone
from decimal import Decimal
import uuid

from sqlalchemy import (
    BigInteger,
    Boolean,
    CHAR,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SourceDocument(Base):
    __tablename__ = "source_documents"
    __table_args__ = (
        UniqueConstraint("audit_case_id", "sha256_hash", name="uq_source_documents_case_sha256"),
        CheckConstraint("file_size_bytes > 0", name="file_size_positive"),
        CheckConstraint(
            "document_category IN ("
            "'WEBFORM_ITR', 'WEBFORM_VAT', 'WEBFORM_PAYE', 'WEBFORM_WHT', "
            "'AUDITED_FINANCIALS', 'TRIAL_BALANCE', 'EFRIS_SALES', 'EFRIS_PURCHASES', "
            "'WHT_CERTIFICATES', 'PAYROLL_SCHEDULE', 'STOCK_SHEET', "
            "'TAX_COMPUTATION', 'SUPPORTING_SCHEDULE', 'UNCLASSIFIED'"
            ")",
            name="document_category_valid",
        ),
        Index("idx_source_docs_case_cat", "audit_case_id", "document_category"),
        Index("idx_source_docs_sha256", "sha256_hash"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    audit_case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("audit_cases.id", ondelete="RESTRICT"), nullable=False
    )
    original_filename: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(150), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(CHAR(64), nullable=False)
    vault_relative_path: Mapped[str] = mapped_column(Text, nullable=False)
    document_category: Mapped[str] = mapped_column(String(50), nullable=False, default="UNCLASSIFIED")
    classification_confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4), nullable=True)
    source_origin_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    ingested_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
    is_archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("false"))
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class DocumentLocation(Base):
    __tablename__ = "document_locations"
    __table_args__ = (
        CheckConstraint(
            "locator_type IN ('SPREADSHEET_CELL', 'SPREADSHEET_ROW', 'PDF_BBOX', 'CSV_ROW', 'TEXT_SPAN')",
            name="locator_type_valid",
        ),
        CheckConstraint("page_number IS NULL OR page_number >= 1", name="page_number_positive"),
        CheckConstraint("row_index IS NULL OR row_index >= 1", name="row_index_positive"),
        Index("idx_doc_locations_doc_page", "source_document_id", "page_number"),
        Index("idx_doc_locations_doc_sheet_row", "source_document_id", "sheet_name", "row_index"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_documents.id", ondelete="CASCADE"), nullable=False
    )
    locator_type: Mapped[str] = mapped_column(String(20), nullable=False)
    sheet_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    row_index: Mapped[int | None] = mapped_column(Integer, nullable=True)
    column_name: Mapped[str | None] = mapped_column(Text, nullable=True)
    cell_ref: Mapped[str | None] = mapped_column(String(32), nullable=True)
    bbox_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    raw_excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"
    __table_args__ = (
        CheckConstraint(
            "ai_provider_label IS NULL OR ai_provider_label IN ('NONE', 'LOCAL_OLLAMA', 'OPT_IN_EXTERNAL')",
            name="ai_provider_label_valid",
        ),
        CheckConstraint(
            "job_status IN ('QUEUED', 'RUNNING', 'EXTRACTED', 'PARTIAL_WITH_WARNINGS', 'FAILED_QUARANTINED')",
            name="job_status_valid",
        ),
        Index("idx_ingestion_jobs_doc_started", "source_document_id", "started_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_documents.id", ondelete="CASCADE"), nullable=False
    )
    parser_name: Mapped[str] = mapped_column(String(80), nullable=False)
    parser_version: Mapped[str] = mapped_column(String(30), nullable=False)
    ai_assist_used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("false"))
    ai_provider_label: Mapped[str | None] = mapped_column(String(80), nullable=True, default="NONE")
    job_status: Mapped[str] = mapped_column(String(30), nullable=False, default="QUEUED")
    rows_total: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    rows_valid: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    rows_flagged: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    error_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ExtractedField(Base):
    __tablename__ = "extracted_fields"
    __table_args__ = (
        CheckConstraint(
            "lineage_stage IN ('RAW', 'EXTRACTED', 'VALIDATED', 'NORMALIZED', 'SUPERSEDED')",
            name="lineage_stage_valid",
        ),
        CheckConstraint(
            "extraction_method IN ('DETERMINISTIC_CELL', 'PDF_TABLE_COORDS', 'REGEX_WEBFORM', 'AI_STRUCTURED_ASSIST')",
            name="extraction_method_valid",
        ),
        Index("idx_extracted_target", "target_domain", "target_record_id"),
        Index("idx_extracted_doc", "source_document_id", "field_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ingestion_job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("ingestion_jobs.id", ondelete="CASCADE"), nullable=False
    )
    source_document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_documents.id", ondelete="CASCADE"), nullable=False
    )
    document_location_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("document_locations.id", ondelete="RESTRICT"), nullable=False
    )
    target_domain: Mapped[str] = mapped_column(String(50), nullable=False)
    target_record_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    field_key: Mapped[str] = mapped_column(String(120), nullable=False)
    raw_string_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    parsed_decimal_value: Mapped[Decimal | None] = mapped_column(Numeric(20, 6), nullable=True)
    parsed_date_value: Mapped[date | None] = mapped_column(Date, nullable=True)
    lineage_stage: Mapped[str] = mapped_column(String(20), nullable=False, default="EXTRACTED")
    extraction_method: Mapped[str] = mapped_column(String(30), nullable=False)
    extraction_confidence: Mapped[Decimal] = mapped_column(
        Numeric(5, 4), nullable=False, default=Decimal("1.0000"), server_default="1.0000"
    )


class ValidationIssue(Base):
    __tablename__ = "validation_issues"
    __table_args__ = (
        CheckConstraint("severity IN ('INFO', 'WARNING', 'BLOCKING')", name="validation_severity_valid"),
        CheckConstraint(
            "resolution_status IN ('OPEN', 'RESOLVED_BY_OVERRIDE', 'ACCEPTED_AS_EVIDENCE', 'DISMISSED')",
            name="validation_resolution_valid",
        ),
        Index("idx_val_issues_case_status", "audit_case_id", "resolution_status", "severity"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    audit_case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("audit_cases.id", ondelete="CASCADE"), nullable=False
    )
    source_document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_documents.id", ondelete="CASCADE"), nullable=False
    )
    extracted_field_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("extracted_fields.id", ondelete="SET NULL"), nullable=True
    )
    issue_code: Mapped[str] = mapped_column(String(60), nullable=False)
    severity: Mapped[str] = mapped_column(String(20), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    resolution_status: Mapped[str] = mapped_column(String(25), nullable=False, default="OPEN")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )


class ManualOverride(Base):
    __tablename__ = "manual_overrides"
    __table_args__ = (
        Index("idx_overrides_extracted", "extracted_field_id", "is_active"),
        Index(
            "uq_manual_overrides_one_active",
            "extracted_field_id",
            unique=True,
            postgresql_where=text("is_active = TRUE"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    audit_case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("audit_cases.id", ondelete="CASCADE"), nullable=False
    )
    extracted_field_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("extracted_fields.id", ondelete="RESTRICT"), nullable=False
    )
    supporting_document_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_documents.id", ondelete="RESTRICT"), nullable=True
    )
    override_reason: Mapped[str] = mapped_column(Text, nullable=False)
    previous_value_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    new_value_text: Mapped[str] = mapped_column(Text, nullable=False)
    new_decimal_value: Mapped[Decimal | None] = mapped_column(Numeric(20, 6), nullable=True)
    new_date_value: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("true"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=text("now()")
    )
