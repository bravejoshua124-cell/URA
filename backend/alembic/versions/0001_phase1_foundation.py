"""Phase 1 foundation schema: cases, vault provenance, rules registry, snapshots

Revision ID: 0001_phase1_foundation
Revises:
Create Date: 2026-12-01 19:30:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_phase1_foundation"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    # 1. taxpayers
    op.create_table(
        "taxpayers",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tin", sa.String(length=20), nullable=False),
        sa.Column("legal_name", sa.Text(), nullable=False),
        sa.Column("trading_name", sa.Text(), nullable=True),
        sa.Column("vat_registration_no", sa.String(length=30), nullable=True),
        sa.Column("tax_station", sa.String(length=120), nullable=True),
        sa.Column("sector", sa.String(length=120), nullable=True),
        sa.Column("entity_type", sa.String(length=40), nullable=False),
        sa.Column("fiscal_year_end_month", sa.SmallInteger(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "fiscal_year_end_month IS NULL OR (fiscal_year_end_month BETWEEN 1 AND 12)",
            name=op.f("ck_taxpayers_fiscal_year_end_month_range"),
        ),
        sa.CheckConstraint(
            "entity_type IN ('INDIVIDUAL', 'COMPANY', 'PARTNERSHIP', 'GOVERNMENT_ENTITY', 'NGO', 'UNKNOWN')",
            name=op.f("ck_taxpayers_entity_type_valid"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_taxpayers")),
        sa.UniqueConstraint("tin", name="uq_taxpayers_tin"),
    )
    op.create_index(
        "idx_taxpayers_legal_name_trgm",
        "taxpayers",
        ["legal_name"],
        unique=False,
        postgresql_using="gin",
        postgresql_ops={"legal_name": "gin_trgm_ops"},
    )

    # 2. audit_cases
    op.create_table(
        "audit_cases",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("taxpayer_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("case_reference", sa.String(length=64), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("audit_scope_summary", sa.Text(), nullable=True),
        sa.Column("period_start", sa.Date(), nullable=True),
        sa.Column("period_end", sa.Date(), nullable=True),
        sa.Column("base_currency", sa.CHAR(length=3), server_default="UGX", nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("investigator_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "status IN ('OPEN', 'IN_ANALYSIS', 'WORKING_PAPERS_READY', 'CLOSED', 'ARCHIVED')",
            name=op.f("ck_audit_cases_audit_case_status_valid"),
        ),
        sa.CheckConstraint(
            "period_start IS NULL OR period_end IS NULL OR period_start <= period_end",
            name=op.f("ck_audit_cases_audit_case_period_range"),
        ),
        sa.ForeignKeyConstraint(
            ["taxpayer_id"], ["taxpayers.id"], name=op.f("fk_audit_cases_taxpayer_id_taxpayers"), ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_audit_cases")),
        sa.UniqueConstraint("case_reference", name="uq_audit_cases_case_reference"),
    )
    op.create_index("idx_audit_cases_status", "audit_cases", ["status"], unique=False)
    op.create_index("idx_audit_cases_taxpayer_id", "audit_cases", ["taxpayer_id"], unique=False)

    # 3. accounting_periods
    op.create_table(
        "accounting_periods",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("audit_case_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("period_code", sa.String(length=20), nullable=False),
        sa.Column("period_granularity", sa.String(length=20), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("fiscal_year_label", sa.String(length=20), nullable=True),
        sa.Column("is_synthetic", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.CheckConstraint(
            "period_granularity IN ('MONTH', 'QUARTER', 'FISCAL_YEAR', 'CALENDAR_YEAR', 'UNKNOWN')",
            name=op.f("ck_accounting_periods_period_granularity_valid"),
        ),
        sa.CheckConstraint(
            "(period_granularity = 'UNKNOWN' AND start_date IS NULL AND end_date IS NULL) "
            "OR (period_granularity <> 'UNKNOWN' AND start_date IS NOT NULL AND end_date IS NOT NULL AND start_date <= end_date)",
            name=op.f("ck_accounting_periods_period_dates_consistency"),
        ),
        sa.ForeignKeyConstraint(
            ["audit_case_id"],
            ["audit_cases.id"],
            name=op.f("fk_accounting_periods_audit_case_id_audit_cases"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_accounting_periods")),
        sa.UniqueConstraint(
            "audit_case_id", "period_code", "period_granularity", name="uq_accounting_periods_case_code_granularity"
        ),
    )

    # 4. statutory_rule_sets
    op.create_table(
        "statutory_rule_sets",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("version_tag", sa.String(length=40), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("is_frozen", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_statutory_rule_sets")),
        sa.UniqueConstraint("version_tag", name="uq_statutory_rule_sets_version_tag"),
    )

    # 5. statutory_rules
    op.create_table(
        "statutory_rules",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rule_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tax_head", sa.String(length=20), nullable=False),
        sa.Column("rule_code", sa.String(length=80), nullable=False),
        sa.Column("effective_from", sa.Date(), nullable=False),
        sa.Column("effective_to", sa.Date(), nullable=True),
        sa.Column("verification_status", sa.String(length=30), nullable=False),
        sa.Column("legal_citation", sa.Text(), nullable=False),
        sa.Column("parameters_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("rounding_mode", sa.String(length=25), server_default="ROUND_HALF_UP", nullable=False),
        sa.CheckConstraint(
            "tax_head IN ('PAYE', 'VAT', 'WHT', 'CIT', 'TPCA_PENALTY')",
            name=op.f("ck_statutory_rules_rule_tax_head_valid"),
        ),
        sa.CheckConstraint(
            "verification_status IN ('VERIFIED', 'UNVERIFIED', 'PROPOSED_UNENACTED')",
            name=op.f("ck_statutory_rules_rule_verification_status_valid"),
        ),
        sa.CheckConstraint(
            "effective_to IS NULL OR effective_to >= effective_from",
            name=op.f("ck_statutory_rules_rule_effective_range_valid"),
        ),
        sa.CheckConstraint(
            "rounding_mode IN ('ROUND_HALF_UP', 'ROUND_DOWN', 'ROUND_UP', 'ROUND_HALF_EVEN')",
            name=op.f("ck_statutory_rules_rule_rounding_mode_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["rule_set_id"],
            ["statutory_rule_sets.id"],
            name=op.f("fk_statutory_rules_rule_set_id_statutory_rule_sets"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_statutory_rules")),
        sa.UniqueConstraint("rule_set_id", "rule_code", "effective_from", name="uq_statutory_rules_set_code_effective"),
    )
    op.create_index("idx_statutory_rules_lookup", "statutory_rules", ["rule_set_id", "tax_head", "effective_from"], unique=False)

    # 6. source_documents
    op.create_table(
        "source_documents",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("audit_case_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("original_filename", sa.Text(), nullable=False),
        sa.Column("mime_type", sa.String(length=150), nullable=False),
        sa.Column("file_size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("sha256_hash", sa.CHAR(length=64), nullable=False),
        sa.Column("vault_relative_path", sa.Text(), nullable=False),
        sa.Column("document_category", sa.String(length=50), nullable=False),
        sa.Column("classification_confidence", sa.Numeric(precision=5, scale=4), nullable=True),
        sa.Column("source_origin_note", sa.Text(), nullable=True),
        sa.Column("ingested_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("is_archived", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("file_size_bytes > 0", name=op.f("ck_source_documents_file_size_positive")),
        sa.CheckConstraint(
            "document_category IN ("
            "'WEBFORM_ITR', 'WEBFORM_VAT', 'WEBFORM_PAYE', 'WEBFORM_WHT', "
            "'AUDITED_FINANCIALS', 'TRIAL_BALANCE', 'EFRIS_SALES', 'EFRIS_PURCHASES', "
            "'WHT_CERTIFICATES', 'PAYROLL_SCHEDULE', 'STOCK_SHEET', "
            "'TAX_COMPUTATION', 'SUPPORTING_SCHEDULE', 'UNCLASSIFIED'"
            ")",
            name=op.f("ck_source_documents_document_category_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["audit_case_id"],
            ["audit_cases.id"],
            name=op.f("fk_source_documents_audit_case_id_audit_cases"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_source_documents")),
        sa.UniqueConstraint("audit_case_id", "sha256_hash", name="uq_source_documents_case_sha256"),
    )
    op.create_index("idx_source_docs_case_cat", "source_documents", ["audit_case_id", "document_category"], unique=False)
    op.create_index("idx_source_docs_sha256", "source_documents", ["sha256_hash"], unique=False)

    # 7. document_locations
    op.create_table(
        "document_locations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_document_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("locator_type", sa.String(length=20), nullable=False),
        sa.Column("sheet_name", sa.Text(), nullable=True),
        sa.Column("page_number", sa.Integer(), nullable=True),
        sa.Column("row_index", sa.Integer(), nullable=True),
        sa.Column("column_name", sa.Text(), nullable=True),
        sa.Column("cell_ref", sa.String(length=32), nullable=True),
        sa.Column("bbox_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("raw_excerpt", sa.Text(), nullable=True),
        sa.CheckConstraint(
            "locator_type IN ('SPREADSHEET_CELL', 'SPREADSHEET_ROW', 'PDF_BBOX', 'CSV_ROW', 'TEXT_SPAN')",
            name=op.f("ck_document_locations_locator_type_valid"),
        ),
        sa.CheckConstraint("page_number IS NULL OR page_number >= 1", name=op.f("ck_document_locations_page_number_positive")),
        sa.CheckConstraint("row_index IS NULL OR row_index >= 1", name=op.f("ck_document_locations_row_index_positive")),
        sa.ForeignKeyConstraint(
            ["source_document_id"],
            ["source_documents.id"],
            name=op.f("fk_document_locations_source_document_id_source_documents"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_document_locations")),
    )
    op.create_index("idx_doc_locations_doc_page", "document_locations", ["source_document_id", "page_number"], unique=False)
    op.create_index(
        "idx_doc_locations_doc_sheet_row", "document_locations", ["source_document_id", "sheet_name", "row_index"], unique=False
    )

    # 8. ingestion_jobs
    op.create_table(
        "ingestion_jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_document_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("parser_name", sa.String(length=80), nullable=False),
        sa.Column("parser_version", sa.String(length=30), nullable=False),
        sa.Column("ai_assist_used", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("ai_provider_label", sa.String(length=80), nullable=True),
        sa.Column("job_status", sa.String(length=30), nullable=False),
        sa.Column("rows_total", sa.Integer(), server_default="0", nullable=False),
        sa.Column("rows_valid", sa.Integer(), server_default="0", nullable=False),
        sa.Column("rows_flagged", sa.Integer(), server_default="0", nullable=False),
        sa.Column("error_summary", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "ai_provider_label IS NULL OR ai_provider_label IN ('NONE', 'LOCAL_OLLAMA', 'OPT_IN_EXTERNAL')",
            name=op.f("ck_ingestion_jobs_ai_provider_label_valid"),
        ),
        sa.CheckConstraint(
            "job_status IN ('QUEUED', 'RUNNING', 'EXTRACTED', 'PARTIAL_WITH_WARNINGS', 'FAILED_QUARANTINED')",
            name=op.f("ck_ingestion_jobs_job_status_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["source_document_id"],
            ["source_documents.id"],
            name=op.f("fk_ingestion_jobs_source_document_id_source_documents"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ingestion_jobs")),
    )
    op.create_index("idx_ingestion_jobs_doc_started", "ingestion_jobs", ["source_document_id", "started_at"], unique=False)

    # 9. extracted_fields
    op.create_table(
        "extracted_fields",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("ingestion_job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_document_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("document_location_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_domain", sa.String(length=50), nullable=False),
        sa.Column("target_record_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("field_key", sa.String(length=120), nullable=False),
        sa.Column("raw_string_value", sa.Text(), nullable=True),
        sa.Column("parsed_decimal_value", sa.Numeric(precision=20, scale=6), nullable=True),
        sa.Column("parsed_date_value", sa.Date(), nullable=True),
        sa.Column("lineage_stage", sa.String(length=20), nullable=False),
        sa.Column("extraction_method", sa.String(length=30), nullable=False),
        sa.Column("extraction_confidence", sa.Numeric(precision=5, scale=4), server_default="1.0000", nullable=False),
        sa.CheckConstraint(
            "lineage_stage IN ('RAW', 'EXTRACTED', 'VALIDATED', 'NORMALIZED', 'SUPERSEDED')",
            name=op.f("ck_extracted_fields_lineage_stage_valid"),
        ),
        sa.CheckConstraint(
            "extraction_method IN ('DETERMINISTIC_CELL', 'PDF_TABLE_COORDS', 'REGEX_WEBFORM', 'AI_STRUCTURED_ASSIST')",
            name=op.f("ck_extracted_fields_extraction_method_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["document_location_id"],
            ["document_locations.id"],
            name=op.f("fk_extracted_fields_document_location_id_document_locations"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["ingestion_job_id"],
            ["ingestion_jobs.id"],
            name=op.f("fk_extracted_fields_ingestion_job_id_ingestion_jobs"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_document_id"],
            ["source_documents.id"],
            name=op.f("fk_extracted_fields_source_document_id_source_documents"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_extracted_fields")),
    )
    op.create_index("idx_extracted_doc", "extracted_fields", ["source_document_id", "field_key"], unique=False)
    op.create_index("idx_extracted_target", "extracted_fields", ["target_domain", "target_record_id"], unique=False)

    # 10. validation_issues
    op.create_table(
        "validation_issues",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("audit_case_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_document_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("extracted_field_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("issue_code", sa.String(length=60), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("resolution_status", sa.String(length=25), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "severity IN ('INFO', 'WARNING', 'BLOCKING')",
            name=op.f("ck_validation_issues_validation_severity_valid"),
        ),
        sa.CheckConstraint(
            "resolution_status IN ('OPEN', 'RESOLVED_BY_OVERRIDE', 'ACCEPTED_AS_EVIDENCE', 'DISMISSED')",
            name=op.f("ck_validation_issues_validation_resolution_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["audit_case_id"],
            ["audit_cases.id"],
            name=op.f("fk_validation_issues_audit_case_id_audit_cases"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["extracted_field_id"],
            ["extracted_fields.id"],
            name=op.f("fk_validation_issues_extracted_field_id_extracted_fields"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["source_document_id"],
            ["source_documents.id"],
            name=op.f("fk_validation_issues_source_document_id_source_documents"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_validation_issues")),
    )
    op.create_index(
        "idx_val_issues_case_status",
        "validation_issues",
        ["audit_case_id", "resolution_status", "severity"],
        unique=False,
    )

    # 11. manual_overrides
    op.create_table(
        "manual_overrides",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("audit_case_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("extracted_field_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("supporting_document_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("override_reason", sa.Text(), nullable=False),
        sa.Column("previous_value_text", sa.Text(), nullable=True),
        sa.Column("new_value_text", sa.Text(), nullable=False),
        sa.Column("new_decimal_value", sa.Numeric(precision=20, scale=6), nullable=True),
        sa.Column("new_date_value", sa.Date(), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["audit_case_id"],
            ["audit_cases.id"],
            name=op.f("fk_manual_overrides_audit_case_id_audit_cases"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["extracted_field_id"],
            ["extracted_fields.id"],
            name=op.f("fk_manual_overrides_extracted_field_id_extracted_fields"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["supporting_document_id"],
            ["source_documents.id"],
            name=op.f("fk_manual_overrides_supporting_document_id_source_documents"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_manual_overrides")),
    )
    op.create_index("idx_overrides_extracted", "manual_overrides", ["extracted_field_id", "is_active"], unique=False)
    op.create_index(
        "uq_manual_overrides_one_active",
        "manual_overrides",
        ["extracted_field_id"],
        unique=True,
        postgresql_where=sa.text("is_active = TRUE"),
    )

    # 12. calculation_runs
    op.create_table(
        "calculation_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("audit_case_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rule_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("engine_name", sa.String(length=50), nullable=False),
        sa.Column("engine_version", sa.String(length=30), nullable=False),
        sa.Column("input_manifest_sha256", sa.CHAR(length=64), nullable=False),
        sa.Column("include_unverified_rules", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("executed_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('SUCCEEDED', 'FAILED')", name=op.f("ck_calculation_runs_calc_run_status_valid")),
        sa.ForeignKeyConstraint(
            ["audit_case_id"],
            ["audit_cases.id"],
            name=op.f("fk_calculation_runs_audit_case_id_audit_cases"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["rule_set_id"],
            ["statutory_rule_sets.id"],
            name=op.f("fk_calculation_runs_rule_set_id_statutory_rule_sets"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_calculation_runs")),
    )
    op.create_index("idx_calc_runs_case_exec", "calculation_runs", ["audit_case_id", "executed_at"], unique=False)

    # 13. calculation_snapshots
    op.create_table(
        "calculation_snapshots",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("calculation_run_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tax_head", sa.String(length=20), nullable=False),
        sa.Column("accounting_period_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("subject_ref", sa.Text(), nullable=True),
        sa.Column("input_payload_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("output_payload_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("confirmed_exposure_ugx", sa.Numeric(precision=18, scale=2), server_default="0.00", nullable=False),
        sa.Column(
            "unverified_scenario_exposure_ugx", sa.Numeric(precision=18, scale=2), server_default="0.00", nullable=False
        ),
        sa.Column("fact_classification", sa.String(length=35), nullable=False),
        sa.CheckConstraint(
            "tax_head IN ('PAYE', 'VAT', 'WHT', 'CIT', 'INVENTORY')",
            name=op.f("ck_calculation_snapshots_snapshot_tax_head_valid"),
        ),
        sa.CheckConstraint(
            "fact_classification IN ('CONFIRMED_OBSERVED', 'DERIVED_FROM_CONFIRMED', "
            "'ESTIMATED_INSUFFICIENT_EVIDENCE', 'ANALYTICAL_PROJECTION')",
            name=op.f("ck_calculation_snapshots_snapshot_fact_classification_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["accounting_period_id"],
            ["accounting_periods.id"],
            name=op.f("fk_calculation_snapshots_accounting_period_id_accounting_periods"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["calculation_run_id"],
            ["calculation_runs.id"],
            name=op.f("fk_calculation_snapshots_calculation_run_id_calculation_runs"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_calculation_snapshots")),
    )
    op.create_index(
        "idx_calc_snap_run_head",
        "calculation_snapshots",
        ["calculation_run_id", "tax_head", "accounting_period_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("idx_calc_snap_run_head", table_name="calculation_snapshots")
    op.drop_table("calculation_snapshots")
    op.drop_index("idx_calc_runs_case_exec", table_name="calculation_runs")
    op.drop_table("calculation_runs")
    op.drop_index("uq_manual_overrides_one_active", table_name="manual_overrides")
    op.drop_index("idx_overrides_extracted", table_name="manual_overrides")
    op.drop_table("manual_overrides")
    op.drop_index("idx_val_issues_case_status", table_name="validation_issues")
    op.drop_table("validation_issues")
    op.drop_index("idx_extracted_target", table_name="extracted_fields")
    op.drop_index("idx_extracted_doc", table_name="extracted_fields")
    op.drop_table("extracted_fields")
    op.drop_index("idx_ingestion_jobs_doc_started", table_name="ingestion_jobs")
    op.drop_table("ingestion_jobs")
    op.drop_index("idx_doc_locations_doc_sheet_row", table_name="document_locations")
    op.drop_index("idx_doc_locations_doc_page", table_name="document_locations")
    op.drop_table("document_locations")
    op.drop_index("idx_source_docs_sha256", table_name="source_documents")
    op.drop_index("idx_source_docs_case_cat", table_name="source_documents")
    op.drop_table("source_documents")
    op.drop_index("idx_statutory_rules_lookup", table_name="statutory_rules")
    op.drop_table("statutory_rules")
    op.drop_table("statutory_rule_sets")
    op.drop_table("accounting_periods")
    op.drop_index("idx_audit_cases_taxpayer_id", table_name="audit_cases")
    op.drop_index("idx_audit_cases_status", table_name="audit_cases")
    op.drop_table("audit_cases")
    op.drop_index("idx_taxpayers_legal_name_trgm", table_name="taxpayers")
    op.drop_table("taxpayers")
