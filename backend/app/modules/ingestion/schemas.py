from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

DocumentCategory = Literal[
    "WEBFORM_ITR",
    "WEBFORM_VAT",
    "WEBFORM_PAYE",
    "WEBFORM_WHT",
    "AUDITED_FINANCIALS",
    "TRIAL_BALANCE",
    "EFRIS_SALES",
    "EFRIS_PURCHASES",
    "WHT_CERTIFICATES",
    "PAYROLL_SCHEDULE",
    "STOCK_SHEET",
    "TAX_COMPUTATION",
    "SUPPORTING_SCHEDULE",
    "UNCLASSIFIED",
]

LocatorType = Literal["SPREADSHEET_CELL", "SPREADSHEET_ROW", "PDF_BBOX", "CSV_ROW", "TEXT_SPAN"]
LineageStage = Literal["RAW", "EXTRACTED", "VALIDATED", "NORMALIZED", "SUPERSEDED"]
ExtractionMethod = Literal["DETERMINISTIC_CELL", "PDF_TABLE_COORDS", "REGEX_WEBFORM", "AI_STRUCTURED_ASSIST"]
IssueSeverity = Literal["INFO", "WARNING", "BLOCKING"]


class DocumentLocationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    source_document_id: UUID
    locator_type: str
    sheet_name: str | None
    page_number: int | None
    row_index: int | None
    column_name: str | None
    cell_ref: str | None
    bbox_json: dict[str, Any] | None
    raw_excerpt: str | None


class IngestionJobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    source_document_id: UUID
    parser_name: str
    parser_version: str
    ai_assist_used: bool
    ai_provider_label: str | None
    job_status: str
    rows_total: int
    rows_valid: int
    rows_flagged: int
    error_summary: str | None
    started_at: datetime
    completed_at: datetime | None


class ManualOverrideRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    audit_case_id: UUID
    extracted_field_id: UUID
    supporting_document_id: UUID | None
    override_reason: str
    previous_value_text: str | None
    new_value_text: str
    new_decimal_value: Decimal | None
    new_date_value: date | None
    is_active: bool
    created_at: datetime


class ExtractedFieldRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ingestion_job_id: UUID
    source_document_id: UUID
    document_location_id: UUID
    target_domain: str
    target_record_id: UUID | None
    field_key: str
    raw_string_value: str | None
    parsed_decimal_value: Decimal | None
    parsed_date_value: date | None
    lineage_stage: str
    extraction_method: str
    extraction_confidence: Decimal
    location: DocumentLocationRead | None = None
    active_override: ManualOverrideRead | None = None
    effective_value_text: str | None = None


class ValidationIssueRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    audit_case_id: UUID
    source_document_id: UUID
    extracted_field_id: UUID | None
    issue_code: str
    severity: str
    message: str
    resolution_status: str
    created_at: datetime


class SourceDocumentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    audit_case_id: UUID
    original_filename: str
    mime_type: str
    file_size_bytes: int
    sha256_hash: str
    vault_relative_path: str
    document_category: str
    classification_confidence: Decimal | None
    source_origin_note: str | None
    ingested_at: datetime
    is_archived: bool
    archived_at: datetime | None
    latest_job: IngestionJobRead | None = None


class DocumentUploadResult(BaseModel):
    duplicate_detected: bool
    message: str
    document: SourceDocumentRead


class DocumentDetailRead(BaseModel):
    document: SourceDocumentRead
    vault_integrity_ok: bool
    ingestion_jobs: list[IngestionJobRead]
    locations: list[DocumentLocationRead]
    extracted_fields: list[ExtractedFieldRead]
    validation_issues: list[ValidationIssueRead]


class ProvenanceFieldCreate(BaseModel):
    locator_type: LocatorType
    sheet_name: str | None = None
    page_number: int | None = Field(default=None, ge=1)
    row_index: int | None = Field(default=None, ge=1)
    column_name: str | None = None
    cell_ref: str | None = Field(default=None, max_length=32)
    bbox_json: dict[str, Any] | None = None
    raw_excerpt: str | None = None

    target_domain: str = Field(..., min_length=1, max_length=50)
    field_key: str = Field(..., min_length=1, max_length=120)
    raw_string_value: str | None = None
    parsed_decimal_value: Decimal | None = None
    parsed_date_value: date | None = None
    lineage_stage: LineageStage = "EXTRACTED"
    extraction_method: ExtractionMethod = "DETERMINISTIC_CELL"
    extraction_confidence: Decimal = Field(default=Decimal("1.0000"), ge=Decimal("0"), le=Decimal("1"))

    validation_issue_code: str | None = Field(default=None, max_length=60)
    validation_severity: IssueSeverity = "WARNING"
    validation_message: str | None = None


class ManualOverrideCreate(BaseModel):
    override_reason: str = Field(..., min_length=3)
    new_value_text: str = Field(..., min_length=1)
    new_decimal_value: Decimal | None = None
    new_date_value: date | None = None
    supporting_document_id: UUID | None = None
