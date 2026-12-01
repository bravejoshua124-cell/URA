export type EntityType =
  | 'INDIVIDUAL'
  | 'COMPANY'
  | 'PARTNERSHIP'
  | 'GOVERNMENT_ENTITY'
  | 'NGO'
  | 'UNKNOWN';

export type AuditCaseStatus =
  | 'OPEN'
  | 'IN_ANALYSIS'
  | 'WORKING_PAPERS_READY'
  | 'CLOSED'
  | 'ARCHIVED';

export type PeriodGranularity =
  | 'MONTH'
  | 'QUARTER'
  | 'FISCAL_YEAR'
  | 'CALENDAR_YEAR'
  | 'UNKNOWN';

export type DocumentCategory =
  | 'WEBFORM_ITR'
  | 'WEBFORM_VAT'
  | 'WEBFORM_PAYE'
  | 'WEBFORM_WHT'
  | 'AUDITED_FINANCIALS'
  | 'TRIAL_BALANCE'
  | 'EFRIS_SALES'
  | 'EFRIS_PURCHASES'
  | 'WHT_CERTIFICATES'
  | 'PAYROLL_SCHEDULE'
  | 'STOCK_SHEET'
  | 'TAX_COMPUTATION'
  | 'SUPPORTING_SCHEDULE'
  | 'UNCLASSIFIED';

export type LocatorType =
  | 'SPREADSHEET_CELL'
  | 'SPREADSHEET_ROW'
  | 'PDF_BBOX'
  | 'CSV_ROW'
  | 'TEXT_SPAN';

export type LineageStage = 'RAW' | 'EXTRACTED' | 'VALIDATED' | 'NORMALIZED' | 'SUPERSEDED';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'PROPOSED_UNENACTED';

export type TaxHeadRule = 'PAYE' | 'VAT' | 'WHT' | 'CIT' | 'TPCA_PENALTY';
export type TaxHeadSnapshot = 'PAYE' | 'VAT' | 'WHT' | 'CIT' | 'INVENTORY';

export type FactClassification =
  | 'CONFIRMED_OBSERVED'
  | 'DERIVED_FROM_CONFIRMED'
  | 'ESTIMATED_INSUFFICIENT_EVIDENCE'
  | 'ANALYTICAL_PROJECTION';

export interface Taxpayer {
  id: string;
  tin: string;
  legal_name: string;
  trading_name: string | null;
  vat_registration_no: string | null;
  tax_station: string | null;
  sector: string | null;
  entity_type: EntityType;
  fiscal_year_end_month: number | null;
  created_at: string;
  updated_at: string;
}

export interface TaxpayerCreate {
  tin: string;
  legal_name: string;
  trading_name?: string | null;
  vat_registration_no?: string | null;
  tax_station?: string | null;
  sector?: string | null;
  entity_type: EntityType;
  fiscal_year_end_month?: number | null;
}

export interface AuditCase {
  id: string;
  taxpayer_id: string;
  taxpayer_tin: string | null;
  taxpayer_legal_name: string | null;
  case_reference: string;
  title: string;
  audit_scope_summary: string | null;
  period_start: string | null;
  period_end: string | null;
  base_currency: string;
  status: AuditCaseStatus;
  investigator_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditCaseCreate {
  taxpayer_id: string;
  case_reference: string;
  title: string;
  audit_scope_summary?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  base_currency?: string;
  status?: AuditCaseStatus;
  investigator_notes?: string | null;
}

export interface AccountingPeriod {
  id: string;
  audit_case_id: string;
  period_code: string;
  period_granularity: PeriodGranularity;
  start_date: string | null;
  end_date: string | null;
  fiscal_year_label: string | null;
  is_synthetic: boolean;
}

export interface AccountingPeriodCreate {
  period_code: string;
  period_granularity: PeriodGranularity;
  start_date?: string | null;
  end_date?: string | null;
  fiscal_year_label?: string | null;
  is_synthetic?: boolean;
}

export interface IngestionJob {
  id: string;
  source_document_id: string;
  parser_name: string;
  parser_version: string;
  ai_assist_used: boolean;
  ai_provider_label: string | null;
  job_status: string;
  rows_total: number;
  rows_valid: number;
  rows_flagged: number;
  error_summary: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface SourceDocument {
  id: string;
  audit_case_id: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  vault_relative_path: string;
  document_category: DocumentCategory;
  classification_confidence: string | null;
  source_origin_note: string | null;
  ingested_at: string;
  is_archived: boolean;
  archived_at: string | null;
  latest_job: IngestionJob | null;
}

export interface DocumentUploadResult {
  duplicate_detected: boolean;
  message: string;
  document: SourceDocument;
}

export interface DocumentLocation {
  id: string;
  source_document_id: string;
  locator_type: LocatorType;
  sheet_name: string | null;
  page_number: number | null;
  row_index: number | null;
  column_name: string | null;
  cell_ref: string | null;
  bbox_json: Record<string, unknown> | null;
  raw_excerpt: string | null;
}

export interface ManualOverride {
  id: string;
  audit_case_id: string;
  extracted_field_id: string;
  supporting_document_id: string | null;
  override_reason: string;
  previous_value_text: string | null;
  new_value_text: string;
  new_decimal_value: string | null;
  new_date_value: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ExtractedField {
  id: string;
  ingestion_job_id: string;
  source_document_id: string;
  document_location_id: string;
  target_domain: string;
  target_record_id: string | null;
  field_key: string;
  raw_string_value: string | null;
  parsed_decimal_value: string | null;
  parsed_date_value: string | null;
  lineage_stage: LineageStage;
  extraction_method: string;
  extraction_confidence: string;
  location: DocumentLocation | null;
  active_override: ManualOverride | null;
  effective_value_text: string | null;
}

export interface ValidationIssue {
  id: string;
  audit_case_id: string;
  source_document_id: string;
  extracted_field_id: string | null;
  issue_code: string;
  severity: 'INFO' | 'WARNING' | 'BLOCKING';
  message: string;
  resolution_status: string;
  created_at: string;
}

export interface DocumentDetail {
  document: SourceDocument;
  vault_integrity_ok: boolean;
  ingestion_jobs: IngestionJob[];
  locations: DocumentLocation[];
  extracted_fields: ExtractedField[];
  validation_issues: ValidationIssue[];
}

export interface StatutoryRule {
  id: string;
  rule_set_id: string;
  tax_head: TaxHeadRule;
  rule_code: string;
  effective_from: string;
  effective_to: string | null;
  verification_status: VerificationStatus;
  legal_citation: string;
  parameters_json: Record<string, unknown>;
  rounding_mode: string;
}

export interface StatutoryRuleSet {
  id: string;
  version_tag: string;
  description: string;
  published_at: string;
  is_frozen: boolean;
  rules: StatutoryRule[];
}

export interface CalculationSnapshot {
  id: string;
  calculation_run_id: string;
  tax_head: TaxHeadSnapshot;
  accounting_period_id: string | null;
  subject_ref: string | null;
  input_payload_json: Record<string, unknown>;
  output_payload_json: Record<string, unknown>;
  confirmed_exposure_ugx: string;
  unverified_scenario_exposure_ugx: string;
  fact_classification: FactClassification;
}

export interface CalculationRun {
  id: string;
  audit_case_id: string;
  rule_set_id: string;
  rule_set_version_tag: string | null;
  engine_name: string;
  engine_version: string;
  input_manifest_sha256: string;
  include_unverified_rules: boolean;
  status: 'SUCCEEDED' | 'FAILED';
  executed_at: string;
  manifest_integrity_verified: boolean;
  total_confirmed_exposure_ugx: string;
  total_unverified_scenario_exposure_ugx: string;
  snapshots: CalculationSnapshot[];
}

export interface SystemStatus {
  service: string;
  version: string;
  environment: string;
  auth_mode: string;
  bind_host: string;
  bind_port: number;
  ai_extraction_mode: string;
  static_serving_enabled: boolean;
  database: {
    connected: boolean;
    alembic_revision: string | null;
  };
  vault: {
    vault_root: string;
    writable: boolean;
    blob_count: number;
    total_bytes: number;
  };
  counts: {
    taxpayers: number;
    audit_cases: number;
    source_documents: number;
    rule_sets: number;
    calculation_runs: number;
  };
}
