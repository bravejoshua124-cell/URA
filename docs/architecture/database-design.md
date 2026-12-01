# Database Design — URA Tax Audit Intelligence Platform

**Database Engine:** PostgreSQL 16+ (local `127.0.0.1:5432`)
**Arithmetic Standard:** Exact `NUMERIC(18,2)` for UGX currency amounts, `NUMERIC(20,6)` for unit prices/quantities/conversion factors, `NUMERIC(9,6)` for tax rates and ratios. Floating-point `REAL` / `DOUBLE PRECISION` is prohibited for financial or tax columns.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    TAXPAYERS ||--o{ AUDIT_CASES : has
    AUDIT_CASES ||--o{ ACCOUNTING_PERIODS : defines
    AUDIT_CASES ||--o{ SOURCE_DOCUMENTS : contains

    SOURCE_DOCUMENTS ||--o{ DOCUMENT_LOCATIONS : indexes
    SOURCE_DOCUMENTS ||--o{ INGESTION_JOBS : processed_by
    INGESTION_JOBS ||--o{ EXTRACTED_FIELDS : produces
    DOCUMENT_LOCATIONS ||--o{ EXTRACTED_FIELDS : locates
    EXTRACTED_FIELDS ||--o{ VALIDATION_ISSUES : triggers
    EXTRACTED_FIELDS ||--o{ MANUAL_OVERRIDES : overridden_by

    AUDIT_CASES ||--o{ FINANCIAL_STATEMENT_FILINGS : tracks
    FINANCIAL_STATEMENT_FILINGS ||--o{ FINANCIAL_STATEMENT_LINES : contains
    COA_CANONICAL_ACCOUNTS ||--o{ FINANCIAL_STATEMENT_LINES : classifies
    AUDIT_CASES ||--o{ YOY_FINANCIAL_ANALYSES : evaluates

    AUDIT_CASES ||--o{ TAX_RETURNS : files
    TAX_RETURNS ||--o{ TAX_RETURN_LINES : details
    TAX_RETURNS ||--o{ TAX_COMPUTATION_ADJUSTMENTS : adjusts
    AUDIT_CASES ||--o{ WHT_CERTIFICATES : collects

    AUDIT_CASES ||--o{ EFRIS_INVOICES : records
    EFRIS_INVOICES ||--o{ EFRIS_INVOICE_LINES : itemizes
    AUDIT_CASES ||--o{ PAYROLL_RECORDS : ingests

    TAXPAYERS ||--o{ CANONICAL_COUNTERPARTIES : transacts_with
    CANONICAL_COUNTERPARTIES ||--o{ COUNTERPARTY_ALIASES : mapped_from
    COUNTERPARTY_MATCH_CANDIDATES }o--|| CANONICAL_COUNTERPARTIES : proposes

    CANONICAL_PRODUCTS ||--o{ PRODUCT_ALIASES : mapped_from
    CANONICAL_PRODUCTS ||--o{ PRODUCT_UNIT_CONVERSIONS : converts
    PRODUCT_MATCH_CANDIDATES }o--|| CANONICAL_PRODUCTS : proposes
    EFRIS_INVOICE_LINES }o--o| CANONICAL_PRODUCTS : normalized_to

    AUDIT_CASES ||--o{ INVENTORY_OBSERVATIONS : captures
    AUDIT_CASES ||--o{ STOCK_RECONSTRUCTIONS : computes

    STATUTORY_RULE_SETS ||--o{ STATUTORY_RULES : versions
    AUDIT_CASES ||--o{ CALCULATION_RUNS : executes
    STATUTORY_RULE_SETS ||--o{ CALCULATION_RUNS : governs
    CALCULATION_RUNS ||--o{ CALCULATION_SNAPSHOTS : freezes

    AUDIT_CASES ||--o{ RECONCILIATION_RUNS : runs
    RECONCILIATION_RUNS ||--o{ RECONCILIATION_VARIANCES : finds

    AUDIT_CASES ||--o{ AUDIT_ISSUES : raises
    AUDIT_ISSUES ||--o{ AUDIT_EVIDENCE_LINKS : supported_by
    CALCULATION_SNAPSHOTS ||--o{ AUDIT_EVIDENCE_LINKS : evidences
    RECONCILIATION_VARIANCES ||--o{ AUDIT_EVIDENCE_LINKS : evidences
    AUDIT_CASES ||--o{ WORKING_PAPER_EXPORTS : produces
```

---

## 2. Core Case, Taxpayer & Period Tables

### 2.1 `taxpayers`
Master taxpayer identity record (case subject or government/corporate entity).
- **PK:** `id UUID PRIMARY KEY`
- **Columns:**
  - `tin VARCHAR(20) NOT NULL`
  - `legal_name TEXT NOT NULL`
  - `trading_name TEXT`
  - `vat_registration_no VARCHAR(30)`
  - `tax_station VARCHAR(120)`
  - `sector VARCHAR(120)`
  - `entity_type VARCHAR(40) NOT NULL` (`INDIVIDUAL`, `COMPANY`, `PARTNERSHIP`, `GOVERNMENT_ENTITY`, `NGO`, `UNKNOWN`)
  - `fiscal_year_end_month SMALLINT CHECK (fiscal_year_end_month BETWEEN 1 AND 12)`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Unique Constraints:** `UNIQUE (tin)`
- **Indexes:** `idx_taxpayers_legal_name_trgm` (GIN trigram index for search).

### 2.2 `audit_cases`
Single-user investigation workspace scope for a taxpayer across selected tax years.
- **PK:** `id UUID PRIMARY KEY`
- **FK:** `taxpayer_id UUID NOT NULL REFERENCES taxpayers(id) ON DELETE RESTRICT`
- **Columns:**
  - `case_reference VARCHAR(64) NOT NULL`
  - `title TEXT NOT NULL`
  - `audit_scope_summary TEXT`
  - `period_start DATE`
  - `period_end DATE`
  - `base_currency CHAR(3) NOT NULL DEFAULT 'UGX'`
  - `status VARCHAR(30) NOT NULL` (`OPEN`, `IN_ANALYSIS`, `WORKING_PAPERS_READY`, `CLOSED`, `ARCHIVED`)
  - `investigator_notes TEXT`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Unique Constraints:** `UNIQUE (case_reference)`
- **Indexes:** `idx_audit_cases_taxpayer_id (taxpayer_id)`, `idx_audit_cases_status (status)`.

### 2.3 `accounting_periods`
Canonical period definitions preventing silent period invention.
- **PK:** `id UUID PRIMARY KEY`
- **FK:** `audit_case_id UUID NOT NULL REFERENCES audit_cases(id) ON DELETE CASCADE`
- **Columns:**
  - `period_code VARCHAR(20) NOT NULL` (e.g., `2024-07`, `FY2023-2024`, `UNKNOWN_SOURCE_PERIOD`)
  - `period_granularity VARCHAR(20) NOT NULL` (`MONTH`, `QUARTER`, `FISCAL_YEAR`, `CALENDAR_YEAR`, `UNKNOWN`)
  - `start_date DATE` (nullable when `period_granularity = 'UNKNOWN'`)
  - `end_date DATE`
  - `fiscal_year_label VARCHAR(20)`
  - `is_synthetic BOOLEAN NOT NULL DEFAULT FALSE`
- **Unique Constraints:** `UNIQUE (audit_case_id, period_code, period_granularity)`
- **Check Constraints:** `CHECK ((period_granularity = 'UNKNOWN' AND start_date IS NULL AND end_date IS NULL) OR (period_granularity <> 'UNKNOWN' AND start_date <= end_date))`

---

## 3. Document Vault, Ingestion & Provenance Tables

### 3.1 `source_documents`
Immutable registry of every uploaded file stored in the private local vault.
- **PK:** `id UUID PRIMARY KEY`
- **FK:** `audit_case_id UUID NOT NULL REFERENCES audit_cases(id) ON DELETE RESTRICT`
- **Columns:**
  - `original_filename TEXT NOT NULL`
  - `mime_type VARCHAR(150) NOT NULL`
  - `file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0)`
  - `sha256_hash CHAR(64) NOT NULL`
  - `vault_relative_path TEXT NOT NULL`
  - `document_category VARCHAR(50) NOT NULL` (`WEBFORM_ITR`, `WEBFORM_VAT`, `WEBFORM_PAYE`, `WEBFORM_WHT`, `AUDITED_FINANCIALS`, `TRIAL_BALANCE`, `EFRIS_SALES`, `EFRIS_PURCHASES`, `WHT_CERTIFICATES`, `PAYROLL_SCHEDULE`, `STOCK_SHEET`, `TAX_COMPUTATION`, `SUPPORTING_SCHEDULE`, `UNCLASSIFIED`)
  - `classification_confidence NUMERIC(5,4)`
  - `source_origin_note TEXT` (e.g., "eTax Webform Export", "Audited FS PDF")
  - `ingested_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `is_archived BOOLEAN NOT NULL DEFAULT FALSE`
  - `archived_at TIMESTAMPTZ`
- **Unique Constraints:** `UNIQUE (audit_case_id, sha256_hash)`
- **Indexes:** `idx_source_docs_case_cat (audit_case_id, document_category)`, `idx_source_docs_sha256 (sha256_hash)`.

### 3.2 `document_locations`
Exact coordinate anchors inside a source document (PDF page/bounding box or Excel sheet/row/cell).
- **PK:** `id UUID PRIMARY KEY`
- **FK:** `source_document_id UUID NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE`
- **Columns:**
  - `locator_type VARCHAR(20) NOT NULL` (`SPREADSHEET_CELL`, `SPREADSHEET_ROW`, `PDF_BBOX`, `CSV_ROW`, `TEXT_SPAN`)
  - `sheet_name TEXT`
  - `page_number INTEGER CHECK (page_number IS NULL OR page_number >= 1)`
  - `row_index INTEGER CHECK (row_index IS NULL OR row_index >= 1)`
  - `column_name TEXT`
  - `cell_ref VARCHAR(32)`
  - `bbox_json JSONB` (`{x0, y0, x1, y1}` normalized PDF coordinates)
  - `raw_excerpt TEXT`
- **Indexes:** `idx_doc_locations_doc_page (source_document_id, page_number)`, `idx_doc_locations_doc_sheet_row (source_document_id, sheet_name, row_index)`.

### 3.3 `ingestion_jobs`
Tracks deterministic parsing and optional opt-in AI extraction attempts per document.
- **PK:** `id UUID PRIMARY KEY`
- **FK:** `source_document_id UUID NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE`
- **Columns:**
  - `parser_name VARCHAR(80) NOT NULL`
  - `parser_version VARCHAR(30) NOT NULL`
  - `ai_assist_used BOOLEAN NOT NULL DEFAULT FALSE`
  - `ai_provider_label VARCHAR(80)` (`NONE`, `LOCAL_OLLAMA`, `OPT_IN_EXTERNAL`)
  - `job_status VARCHAR(30) NOT NULL` (`QUEUED`, `RUNNING`, `EXTRACTED`, `PARTIAL_WITH_WARNINGS`, `FAILED_QUARANTINED`)
  - `rows_total INTEGER NOT NULL DEFAULT 0`
  - `rows_valid INTEGER NOT NULL DEFAULT 0`
  - `rows_flagged INTEGER NOT NULL DEFAULT 0`
  - `error_summary TEXT`
  - `started_at TIMESTAMPTZ NOT NULL DEFAULT now()`
  - `completed_at TIMESTAMPTZ`

### 3.4 `extracted_fields`
Immutable raw extracted values prior to normalization or investigator correction.
- **PK:** `id UUID PRIMARY KEY`
- **FKs:**
  - `ingestion_job_id UUID NOT NULL REFERENCES ingestion_jobs(id) ON DELETE CASCADE`
  - `source_document_id UUID NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE`
  - `document_location_id UUID NOT NULL REFERENCES document_locations(id) ON DELETE RESTRICT`
- **Columns:**
  - `target_domain VARCHAR(50) NOT NULL`
  - `target_record_id UUID` (populated once bound to canonical table row)
  - `field_key VARCHAR(120) NOT NULL`
  - `raw_string_value TEXT`
  - `parsed_decimal_value NUMERIC(20,6)`
  - `parsed_date_value DATE`
  - `lineage_stage VARCHAR(20) NOT NULL DEFAULT 'EXTRACTED'` (`RAW`, `EXTRACTED`, `VALIDATED`, `NORMALIZED`, `SUPERSEDED`)
  - `extraction_method VARCHAR(30) NOT NULL` (`DETERMINISTIC_CELL`, `PDF_TABLE_COORDS`, `REGEX_WEBFORM`, `AI_STRUCTURED_ASSIST`)
  - `extraction_confidence NUMERIC(5,4) NOT NULL DEFAULT 1.0000`
- **Indexes:** `idx_extracted_target (target_domain, target_record_id)`, `idx_extracted_doc (source_document_id, field_key)`.

### 3.5 `validation_issues`
Non-destructive log of missing dates, unmapped VAT categories, arithmetic imbalances, or format errors.
- **PK:** `id UUID PRIMARY KEY`
- **FKs:**
  - `audit_case_id UUID NOT NULL REFERENCES audit_cases(id) ON DELETE CASCADE`
  - `source_document_id UUID NOT NULL REFERENCES source_documents(id) ON DELETE CASCADE`
  - `extracted_field_id UUID REFERENCES extracted_fields(id) ON DELETE SET NULL`
- **Columns:**
  - `issue_code VARCHAR(60) NOT NULL` (e.g., `UNKNOWN_VAT_CATEGORY`, `MISSING_TRANSACTION_DATE`, `BALANCE_SHEET_OUT_OF_BALANCE`, `GROSS_PAY_MISMATCH`)
  - `severity VARCHAR(20) NOT NULL` (`INFO`, `WARNING`, `BLOCKING`)
  - `message TEXT NOT NULL`
  - `resolution_status VARCHAR(25) NOT NULL DEFAULT 'OPEN'` (`OPEN`, `RESOLVED_BY_OVERRIDE`, `ACCEPTED_AS_EVIDENCE`, `DISMISSED`)
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Indexes:** `idx_val_issues_case_status (audit_case_id, resolution_status, severity)`.

### 3.6 `manual_overrides`
Append-only ledger of investigator corrections; never overwrites `extracted_fields`.
- **PK:** `id UUID PRIMARY KEY`
- **FKs:**
  - `audit_case_id UUID NOT NULL REFERENCES audit_cases(id) ON DELETE CASCADE`
  - `extracted_field_id UUID NOT NULL REFERENCES extracted_fields(id) ON DELETE RESTRICT`
  - `supporting_document_id UUID REFERENCES source_documents(id) ON DELETE RESTRICT`
- **Columns:**
  - `override_reason TEXT NOT NULL`
  - `previous_value_text TEXT`
  - `new_value_text TEXT NOT NULL`
  - `new_decimal_value NUMERIC(20,6)`
  - `new_date_value DATE`
  - `is_active BOOLEAN NOT NULL DEFAULT TRUE`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Indexes:** `idx_overrides_extracted (extracted_field_id, is_active)`.

---

## 4. Counterparty & Product Identity Resolution Tables

### 4.1 `canonical_counterparties` & `counterparty_aliases`
- `canonical_counterparties`: `id PK`, `audit_case_id FK`, `tin VARCHAR(20)`, `canonical_name TEXT NOT NULL`, `is_government_entity BOOLEAN NOT NULL DEFAULT FALSE`, `gov_registry_code VARCHAR(40)`, `verification_status VARCHAR(30) NOT NULL` (`TIN_VERIFIED`, `CONFIRMED_BY_INVESTIGATOR`, `PROVISIONAL_SINGLE_SOURCE`).
  - Unique: `UNIQUE (audit_case_id, tin) WHERE tin IS NOT NULL`
- `counterparty_aliases`: `id PK`, `canonical_counterparty_id FK`, `raw_name TEXT NOT NULL`, `raw_tin VARCHAR(20)`, `source_document_id FK`, `link_status VARCHAR(25) NOT NULL` (`EXACT_TIN_MATCH`, `MANUAL_CONFIRMED`, `REJECTED`).
  - Unique: `UNIQUE (canonical_counterparty_id, raw_name, COALESCE(raw_tin, ''))`

### 4.2 `counterparty_match_candidates`
Stores algorithmic name-similarity suggestions strictly separated from canonical merges.
- `id PK`, `audit_case_id FK`, `left_raw_name TEXT NOT NULL`, `left_raw_tin VARCHAR(20)`, `right_counterparty_id FK`, `similarity_score NUMERIC(5,2) NOT NULL`, `match_signals_json JSONB NOT NULL`, `decision_status VARCHAR(20) NOT NULL DEFAULT 'PROPOSED'` (`PROPOSED`, `CONFIRMED`, `REJECTED`).

### 4.3 `canonical_products`, `product_aliases`, `product_unit_conversions`, `product_match_candidates`
- `canonical_products`: `id PK`, `audit_case_id FK`, `canonical_sku_code VARCHAR(80)`, `canonical_name TEXT NOT NULL`, `goods_category TEXT`, `base_uom VARCHAR(24) NOT NULL` (e.g., `kg`, `litre`, `piece`, `bag_50kg`), `spec_signature TEXT`, `is_confirmed BOOLEAN NOT NULL DEFAULT FALSE`.
- `product_aliases`: `id PK`, `canonical_product_id FK`, `raw_description TEXT NOT NULL`, `side VARCHAR(15) NOT NULL` (`PURCHASE`, `SALE`, `STOCK`), `source_uom VARCHAR(24)`, `link_basis VARCHAR(25) NOT NULL` (`EXACT_CODE`, `EXACT_NORMALIZED`, `MANUAL_CONFIRMED`, `REVOKED`), `confirmed_at TIMESTAMPTZ`, `rationale TEXT`.
  - Unique: `UNIQUE (canonical_product_id, raw_description, side)` where `link_basis <> 'REVOKED'`.
- `product_unit_conversions`: `id PK`, `canonical_product_id FK`, `from_uom VARCHAR(24) NOT NULL`, `to_base_uom VARCHAR(24) NOT NULL`, `multiplier NUMERIC(20,6) NOT NULL CHECK (multiplier > 0)`, `evidence_basis VARCHAR(30) NOT NULL` (`PACKAGING_SPEC_EXACT`, `DOCUMENTED_INVOICE_NOTE`, `INVESTIGATOR_CONFIRMED`), `source_document_id FK`.
- `product_match_candidates`: `id PK`, `audit_case_id FK`, `purchase_raw_description TEXT NOT NULL`, `sale_raw_description TEXT NOT NULL`, `similarity_score NUMERIC(5,2) NOT NULL`, `spec_conflict BOOLEAN NOT NULL DEFAULT FALSE`, `matched_tokens_json JSONB NOT NULL`, `decision_status VARCHAR(20) NOT NULL DEFAULT 'PROPOSED'` (`PROPOSED`, `CONFIRMED`, `REJECTED`).

---

## 5. Financial Statements & Year-on-Year Analysis Tables

### 5.1 `coa_canonical_accounts`
Standard Ugandan financial statement taxonomy (Income Statement, Balance Sheet, Cash Flow, Tax Computation lines).
- `id PK`, `account_code VARCHAR(40) UNIQUE NOT NULL`, `account_name TEXT NOT NULL`, `statement_type VARCHAR(30) NOT NULL` (`INCOME_STATEMENT`, `BALANCE_SHEET`, `TAX_COMPUTATION`, `CASH_FLOW`), `section_code VARCHAR(40) NOT NULL` (`REVENUE`, `COST_OF_SALES`, `OPERATING_EXPENSES`, `NON_CURRENT_ASSETS`, `CURRENT_ASSETS`, `INVENTORY`, `RECEIVABLES`, `CURRENT_LIABILITIES`, `NON_CURRENT_LIABILITIES`, `EQUITY`), `normal_balance VARCHAR(10) NOT NULL` (`DEBIT`, `CREDIT`).

### 5.2 `financial_statement_filings` & `financial_statement_lines`
- `financial_statement_filings`: `id PK`, `audit_case_id FK`, `accounting_period_id FK`, `source_document_id FK`, `statement_basis VARCHAR(30) NOT NULL` (`AUDITED_FS`, `MANAGEMENT_ACCOUNTS`, `ITR_EMBEDDED_FS`, `TRIAL_BALANCE`), `reporting_standard VARCHAR(30)` (`IFRS`, `IFRS_FOR_SME`, `UNKNOWN`), `currency CHAR(3) NOT NULL DEFAULT 'UGX'`, `is_balanced BOOLEAN`, `balance_difference NUMERIC(18,2)`.
- `financial_statement_lines`: `id PK`, `filing_id FK REFERENCES financial_statement_filings(id) ON DELETE CASCADE`, `source_document_id FK`, `document_location_id FK`, `raw_line_label TEXT NOT NULL`, `canonical_account_id FK REFERENCES coa_canonical_accounts(id)`, `mapping_status VARCHAR(20) NOT NULL` (`MAPPED_EXACT`, `MAPPED_MANUAL`, `UNMAPPED`), `raw_amount NUMERIC(18,2) NOT NULL`, `comparative_prior_amount NUMERIC(18,2)`, `normalized_amount NUMERIC(18,2) NOT NULL`, `note_reference VARCHAR(30)`.
  - Indexes: `idx_fs_lines_filing_acct (filing_id, canonical_account_id)`.

### 5.3 `yoy_financial_analyses`
Persisted Year-on-Year variance & financial ratio snapshots (`Revenue Growth %`, `Gross Margin %`, `Inventory Turnover`, `Cost of Sales %`, `Payables/Receivables Days`, anomalous swings).
- `id PK`, `audit_case_id FK`, `prior_filing_id FK`, `current_filing_id FK`, `canonical_account_id FK`, `prior_amount NUMERIC(18,2)`, `current_amount NUMERIC(18,2)`, `absolute_change NUMERIC(18,2)`, `percent_change NUMERIC(9,4)`, `ratio_or_metric_code VARCHAR(50)`, `anomaly_flag BOOLEAN NOT NULL DEFAULT FALSE`, `calculation_run_id FK`.

---

## 6. Tax Returns, Computations & WHT Certificates

### 6.1 `tax_returns` & `tax_return_lines`
Covers webform returns (`VAT-10`, `ITR DT-101`, `PAYE`, `WHT`, `PRESUMPTIVE`) without altering raw declared boxes.
- `tax_returns`: `id PK`, `audit_case_id FK`, `accounting_period_id FK`, `source_document_id FK`, `tax_head VARCHAR(20) NOT NULL` (`VAT`, `ITR`, `PAYE`, `WHT`), `return_form_code VARCHAR(30) NOT NULL`, `filing_type VARCHAR(20) NOT NULL` (`ORIGINAL`, `AMENDED`, `ASSESSMENT`), `filing_date DATE`, `acknowledgement_no VARCHAR(80)`, `declared_tax_payable NUMERIC(18,2)`, `declared_tax_credit NUMERIC(18,2)`, `validation_status VARCHAR(25) NOT NULL`.
  - Unique: `UNIQUE (audit_case_id, tax_head, accounting_period_id, filing_type, COALESCE(acknowledgement_no, id::text))`.
- `tax_return_lines`: `id PK`, `tax_return_id FK ON DELETE CASCADE`, `document_location_id FK`, `box_code VARCHAR(40) NOT NULL`, `box_label TEXT NOT NULL`, `raw_value_text TEXT`, `declared_amount NUMERIC(18,2)`, `tax_category_status VARCHAR(30) NOT NULL DEFAULT 'DECLARED'`.
  - Indexes: `idx_return_lines_box (tax_return_id, box_code)`.

### 6.2 `tax_computation_adjustments`
Stores Schedule of Tax Computation add-backs & deductions reconciling Accounting Profit to Chargeable Income (`wear & tear`, `non-allowable expenses`, `provisions`, `disallowed donations`, `brought-forward losses`).
- `id PK`, `audit_case_id FK`, `tax_return_id FK`, `source_document_id FK`, `document_location_id FK`, `adjustment_type VARCHAR(30) NOT NULL` (`ADD_BACK`, `DEDUCTION`, `CAPITAL_ALLOWANCE`, `LOSS_BROUGHT_FORWARD`), `description TEXT NOT NULL`, `claimed_amount NUMERIC(18,2) NOT NULL`, `verified_amount NUMERIC(18,2)`, `statutory_reference VARCHAR(120)`.

### 6.3 `wht_certificates`
Stores WHT certificates issued by or received by the taxpayer (`6% WHT VAT`, `6% Goods/Services`, `15% Professional/Management/Rent/Interest/Dividends`, etc.).
- `id PK`, `audit_case_id FK`, `source_document_id FK`, `document_location_id FK`, `certificate_number VARCHAR(80)`, `direction VARCHAR(20) NOT NULL` (`WITHHELD_BY_TAXPAYER`, `SUFFERED_BY_TAXPAYER`), `withholding_agent_id FK REFERENCES canonical_counterparties(id)`, `payee_counterparty_id FK REFERENCES canonical_counterparties(id)`, `payment_date DATE`, `accounting_period_id FK`, `gross_payment_amount NUMERIC(18,2) NOT NULL`, `wht_rate NUMERIC(9,6) NOT NULL`, `wht_amount NUMERIC(18,2) NOT NULL`, `income_type VARCHAR(60)`, `claimed_in_tax_return_id FK REFERENCES tax_returns(id)`.
  - Unique: `UNIQUE (audit_case_id, certificate_number) WHERE certificate_number IS NOT NULL`.
  - Indexes: `idx_wht_cert_case_dir (audit_case_id, direction, accounting_period_id)`.

---

## 7. EFRIS Transactions & Payroll Tables

### 7.1 `efris_invoices` & `efris_invoice_lines`
- `efris_invoices`: `id PK`, `audit_case_id FK`, `source_document_id FK`, `direction VARCHAR(15) NOT NULL` (`SALE`, `PURCHASE`), `fiscal_document_number VARCHAR(80) NOT NULL`, `invoice_category VARCHAR(40) NOT NULL` (`STANDARD`, `CREDIT_NOTE`, `DEBIT_NOTE`, `EXPORT`, `UNKNOWN`), `issue_date DATE`, `accounting_period_id FK`, `period_resolution_status VARCHAR(25) NOT NULL` (`RESOLVED`, `MISSING_OR_AMBIGUOUS`), `seller_counterparty_id FK`, `buyer_counterparty_id FK`, `seller_tin_raw VARCHAR(20)`, `seller_name_raw TEXT`, `buyer_tin_raw VARCHAR(20)`, `buyer_name_raw TEXT`, `net_amount NUMERIC(18,2) NOT NULL`, `vat_amount NUMERIC(18,2) NOT NULL`, `led_payable NUMERIC(18,2) NOT NULL DEFAULT 0`, `device_no VARCHAR(60)`.
  - Unique: `UNIQUE (audit_case_id, direction, fiscal_document_number)` (or flagged duplicate invoice table if duplicate fiscal numbers appear in source).
  - Indexes: `idx_efris_inv_case_dir_period (audit_case_id, direction, accounting_period_id)`, `idx_efris_inv_fdoc (fiscal_document_number)`.
- `efris_invoice_lines`: `id PK`, `efris_invoice_id FK ON DELETE CASCADE`, `document_location_id FK`, `raw_item_name TEXT NOT NULL`, `raw_goods_category TEXT`, `canonical_product_id FK REFERENCES canonical_products(id)`, `tax_category_raw VARCHAR(40)`, `tax_category_canonical VARCHAR(30) NOT NULL` (`STANDARD_18`, `ZERO_RATED`, `EXEMPT`, `DEEMED`, `UNKNOWN_TAX_CATEGORY`), `quantity NUMERIC(20,6)`, `unit_price NUMERIC(20,6)`, `quantity_is_derived BOOLEAN NOT NULL DEFAULT FALSE`, `net_amount NUMERIC(18,2) NOT NULL`, `vat_amount NUMERIC(18,2) NOT NULL`.
  - Indexes: `idx_efris_lines_prod (canonical_product_id)`, `idx_efris_lines_tax_cat (tax_category_canonical)`.

### 7.2 `payroll_records` & `payroll_secondary_assessments`
- `payroll_records`: `id PK`, `audit_case_id FK`, `source_document_id FK`, `document_location_id FK`, `accounting_period_id FK`, `period_resolution_status VARCHAR(25) NOT NULL`, `employee_tin_raw VARCHAR(20)`, `employee_name_raw TEXT NOT NULL`, `employer_tin_raw VARCHAR(20)`, `employer_name_raw TEXT NOT NULL`, `canonical_employer_id FK REFERENCES canonical_counterparties(id)`, `basic_salary NUMERIC(18,2) NOT NULL DEFAULT 0`, `taxable_allowances_total NUMERIC(18,2) NOT NULL DEFAULT 0`, `benefits_breakdown_json JSONB NOT NULL`, `reported_gross_income NUMERIC(18,2) NOT NULL`, `recomputed_gross_income NUMERIC(18,2) NOT NULL`, `gross_discrepancy NUMERIC(18,2) NOT NULL DEFAULT 0`, `paye_deducted NUMERIC(18,2) NOT NULL DEFAULT 0`.
  - Indexes: `idx_payroll_case_emp_period (audit_case_id, employee_tin_raw, accounting_period_id)`.
- `payroll_secondary_assessments`: `id PK`, `audit_case_id FK`, `calculation_run_id FK`, `employee_tin VARCHAR(20) NOT NULL`, `accounting_period_id FK NOT NULL`, `primary_employer_id FK`, `secondary_employer_id FK`, `primary_determination_basis VARCHAR(40) NOT NULL` (`GOVERNMENT_EMPLOYER_PRIORITY`, `HIGHEST_CONCURRENT_GROSS`, `INVESTIGATOR_CONFIRMED`), `secondary_gross NUMERIC(18,2) NOT NULL`, `secondary_paye_remitted NUMERIC(18,2) NOT NULL`, `expected_secondary_paye NUMERIC(18,2) NOT NULL`, `paye_shortfall NUMERIC(18,2) NOT NULL`.

---

## 8. Inventory & Price Intelligence Tables

### 8.1 `inventory_observations`
Observed physical counts, opening/closing stock values from Balance Sheets, or stock-card quantities.
- `id PK`, `audit_case_id FK`, `accounting_period_id FK`, `canonical_product_id FK`, `source_document_id FK`, `document_location_id FK`, `observation_type VARCHAR(30) NOT NULL` (`OPENING_STOCK`, `CLOSING_STOCK_PER_FS`, `PHYSICAL_COUNT`, `STOCK_ADJUSTMENT`), `quantity NUMERIC(20,6)`, `uom VARCHAR(24)`, `total_cost_value NUMERIC(18,2)`, `unit_cost NUMERIC(20,6)`.

### 8.2 `stock_reconstructions`
Stores output of stock conservation checks with explicit sufficiency gating.
- `id PK`, `audit_case_id FK`, `calculation_run_id FK`, `canonical_product_id FK`, `period_start DATE NOT NULL`, `period_end DATE NOT NULL`, `sufficiency_status VARCHAR(35) NOT NULL` (`SUFFICIENT_EVIDENCE`, `PARTIAL_UOM_GAPS`, `INSUFFICIENT_NO_OPENING_STOCK`, `INSUFFICIENT_UNMATCHED_ITEMS`), `opening_qty NUMERIC(20,6)`, `purchased_qty NUMERIC(20,6)`, `sold_qty NUMERIC(20,6)`, `implied_closing_qty NUMERIC(20,6)`, `declared_closing_qty NUMERIC(20,6)`, `qty_variance NUMERIC(20,6)`, `implied_cogs_ugx NUMERIC(18,2)`, `fact_classification VARCHAR(35) NOT NULL` (`DERIVED_FROM_CONFIRMED`, `ESTIMATED_INSUFFICIENT_EVIDENCE`).

### 8.3 `product_price_benchmarks`
Reference or historical cross-period unit price baselines explicitly marked with `benchmark_source`.
- `id PK`, `canonical_product_id FK`, `goods_category TEXT`, `base_uom VARCHAR(24) NOT NULL`, `benchmark_avg_unit_cost NUMERIC(20,6)`, `benchmark_avg_sell_price NUMERIC(20,6)`, `benchmark_source VARCHAR(40) NOT NULL` (`TAXPAYER_PRIOR_PERIOD`, `MARKET_REFERENCE_VERIFIED`, `MARKET_REFERENCE_UNVERIFIED`), `effective_date DATE`, `citation TEXT`.

---

## 9. Statutory Rule Registry & Calculation Reproducibility

### 9.1 `statutory_rule_sets` & `statutory_rules`
- `statutory_rule_sets`: `id PK`, `version_tag VARCHAR(40) UNIQUE NOT NULL`, `description TEXT NOT NULL`, `published_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `is_frozen BOOLEAN NOT NULL DEFAULT FALSE`.
- `statutory_rules`: `id PK`, `rule_set_id FK REFERENCES statutory_rule_sets(id) ON DELETE RESTRICT`, `tax_head VARCHAR(20) NOT NULL` (`PAYE`, `VAT`, `WHT`, `CIT`, `TPCA_PENALTY`), `rule_code VARCHAR(80) NOT NULL`, `effective_from DATE NOT NULL`, `effective_to DATE`, `verification_status VARCHAR(30) NOT NULL` (`VERIFIED`, `UNVERIFIED`, `PROPOSED_UNENACTED`), `legal_citation TEXT NOT NULL`, `parameters_json JSONB NOT NULL` (brackets, thresholds, rates stored as exact decimal strings), `rounding_mode VARCHAR(25) NOT NULL DEFAULT 'ROUND_HALF_UP'`.
  - Unique: `UNIQUE (rule_set_id, rule_code, effective_from)`.
  - Check: `CHECK (effective_to IS NULL OR effective_to >= effective_from)`.

### 9.2 `calculation_runs` & `calculation_snapshots`
Guarantees 100% deterministic reproducibility.
- `calculation_runs`: `id PK`, `audit_case_id FK`, `rule_set_id FK REFERENCES statutory_rule_sets(id) ON DELETE RESTRICT`, `engine_name VARCHAR(50) NOT NULL`, `engine_version VARCHAR(30) NOT NULL`, `input_manifest_sha256 CHAR(64) NOT NULL`, `include_unverified_rules BOOLEAN NOT NULL DEFAULT FALSE`, `status VARCHAR(20) NOT NULL` (`SUCCEEDED`, `FAILED`), `executed_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- `calculation_snapshots`: `id PK`, `calculation_run_id FK REFERENCES calculation_runs(id) ON DELETE CASCADE`, `tax_head VARCHAR(20) NOT NULL`, `accounting_period_id FK`, `subject_ref TEXT`, `input_payload_json JSONB NOT NULL` (all decimal numbers serialized as strings), `output_payload_json JSONB NOT NULL`, `confirmed_exposure_ugx NUMERIC(18,2) NOT NULL DEFAULT 0`, `unverified_scenario_exposure_ugx NUMERIC(18,2) NOT NULL DEFAULT 0`, `fact_classification VARCHAR(35) NOT NULL`.
  - Indexes: `idx_calc_snap_run_head (calculation_run_id, tax_head, accounting_period_id)`.

---

## 10. Reconciliation, Audit Issues & Working Papers

### 10.1 `reconciliation_runs` & `reconciliation_variances`
- `reconciliation_runs`: `id PK`, `audit_case_id FK`, `reconciliation_type VARCHAR(40) NOT NULL` (`TRI_WAY_ITR_VAT_EFRIS`, `VAT_INPUT_VS_EFRIS`, `WHT_RECONCILIATION`, `PAYE_SECONDARY`, `YOY_FINANCIALS`, `INVENTORY_COGS`), `calculation_run_id FK`, `executed_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- `reconciliation_variances`: `id PK`, `reconciliation_run_id FK ON DELETE CASCADE`, `accounting_period_id FK`, `variance_code VARCHAR(60) NOT NULL`, `left_source_label VARCHAR(40) NOT NULL`, `left_amount NUMERIC(18,2) NOT NULL`, `right_source_label VARCHAR(40) NOT NULL`, `right_amount NUMERIC(18,2) NOT NULL`, `variance_amount NUMERIC(18,2) NOT NULL`, `severity VARCHAR(20) NOT NULL` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `fact_classification VARCHAR(35) NOT NULL`, `explanation TEXT NOT NULL`.

### 10.2 `audit_issues`, `audit_evidence_links` & `working_paper_exports`
- `audit_issues`: `id PK`, `audit_case_id FK`, `issue_ref VARCHAR(40) NOT NULL`, `tax_head VARCHAR(20) NOT NULL`, `title TEXT NOT NULL`, `narrative TEXT NOT NULL`, `statutory_basis TEXT`, `quantified_exposure_ugx NUMERIC(18,2)`, `exposure_status VARCHAR(30) NOT NULL` (`CONFIRMED_COMPUTED`, `ESTIMATED_REQUIRES_DOCS`, `UNVERIFIED_RULE_DEPENDENT`, `QUALITATIVE_RISK`), `lifecycle_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'` (`DRAFT`, `UNDER_REVIEW`, `SUBSTANTIATED`, `INCLUDED_IN_REPORT`, `DISMISSED`), `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
  - Unique: `UNIQUE (audit_case_id, issue_ref)`.
- `audit_evidence_links`: `id PK`, `audit_issue_id FK ON DELETE CASCADE`, `evidence_type VARCHAR(35) NOT NULL` (`SOURCE_DOCUMENT`, `EXTRACTED_FIELD`, `RECONCILIATION_VARIANCE`, `CALCULATION_SNAPSHOT`, `STOCK_RECONSTRUCTION`, `INVESTIGATOR_NOTE`), `source_document_id FK`, `document_location_id FK`, `reconciliation_variance_id FK`, `calculation_snapshot_id FK`, `stock_reconstruction_id FK`, `caption TEXT NOT NULL`.
- `working_paper_exports`: `id PK`, `audit_case_id FK`, `export_format VARCHAR(15) NOT NULL` (`XLSX`, `PDF`, `JSON_BUNDLE`), `vault_relative_path TEXT NOT NULL`, `sha256_hash CHAR(64) NOT NULL`, `included_issue_ids JSONB NOT NULL`, `generated_at TIMESTAMPTZ NOT NULL DEFAULT now()`.

---

## 11. Data Retention, Deletion & Immutability Rules

1. **No Hard Delete on Source Evidence:** `source_documents`, `document_locations`, `extracted_fields`, `calculation_runs`, `calculation_snapshots`, and `manual_overrides` use `ON DELETE RESTRICT` or soft-archival (`is_archived = TRUE`). Once a `calculation_run` references a `statutory_rule_set`, that rule set is automatically flipped to `is_frozen = TRUE` and cannot be modified.
2. **Case Cleanup Semantics:** Only empty/draft `audit_cases` with zero confirmed working papers may be purged, via an explicit cascade command that records deletion metadata before removing unreferenced vault blobs.
3. **Audit Trail Immutability:** Editing an extracted number via the UI writes an append-only `manual_overrides` row and marks the prior override `is_active = FALSE`, leaving `extracted_fields.raw_string_value` permanently intact.
