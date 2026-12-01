# Canonical Financial Statements & YoY Models

Covers Balance Sheet, Income Statement, Cash Flow, Tax Computation Schedules, and Year-on-Year Financial Analysis.

---

## 1. `coa_canonical_accounts` (Standard Chart of Accounts Taxonomy)

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Canonical account identifier |
| `account_code` | `VARCHAR(40)` | No | UNIQUE | Standardized hierarchical code (e.g., `IS.REV.LOCAL`, `IS.COS.PURCHASES`, `BS.CA.INVENTORY`) |
| `account_name` | `TEXT` | No | | Official canonical line name |
| `statement_type` | `VARCHAR(30)` | No | `INCOME_STATEMENT`, `BALANCE_SHEET`, `TAX_COMPUTATION`, `CASH_FLOW` | Statement category |
| `section_code` | `VARCHAR(40)` | No | `REVENUE`, `COST_OF_SALES`, `OPERATING_EXPENSES`, `FINANCE_COSTS`, `NON_CURRENT_ASSETS`, `CURRENT_ASSETS`, `INVENTORY`, `RECEIVABLES`, `CURRENT_LIABILITIES`, `NON_CURRENT_LIABILITIES`, `EQUITY` | Standard reporting bucket |
| `normal_balance` | `VARCHAR(10)` | No | `DEBIT`, `CREDIT` | Sign convention validation anchor |

---

## 2. `financial_statement_filings`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Statement filing identifier |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning audit case |
| `accounting_period_id` | `UUID` | No | FK -> `accounting_periods(id)` | Fiscal period covered |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source PDF/Excel filing |
| `statement_basis` | `VARCHAR(30)` | No | `AUDITED_FS`, `MANAGEMENT_ACCOUNTS`, `ITR_EMBEDDED_FS`, `TRIAL_BALANCE` | Evidentiary reliability tier |
| `reporting_standard` | `VARCHAR(30)` | Yes | `IFRS`, `IFRS_FOR_SME`, `UNKNOWN` | Accounting framework declared |
| `currency` | `CHAR(3)` | No | Default `'UGX'` | Reporting currency |
| `is_balanced` | `BOOLEAN` | Yes | | `Assets == Equity + Liabilities` validation flag |
| `balance_difference` | `NUMERIC(18,2)` | Yes | | Non-zero out-of-balance discrepancy if any |

---

## 3. `financial_statement_lines`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Statement line identifier |
| `filing_id` | `UUID` | No | FK -> `financial_statement_filings(id)` | Parent filing |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source document |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Exact page/bbox or Excel cell |
| `raw_line_label` | `TEXT` | No | | Verbatim line label from taxpayer document |
| `canonical_account_id` | `UUID` | Yes | FK -> `coa_canonical_accounts(id)` | Mapped canonical CoA line (`NULL` if unmapped) |
| `mapping_status` | `VARCHAR(20)` | No | `MAPPED_EXACT`, `MAPPED_MANUAL`, `UNMAPPED` | Controls inclusion in YoY & tax engines |
| `raw_amount` | `NUMERIC(18,2)` | No | | Current period figure exactly as extracted |
| `comparative_prior_amount` | `NUMERIC(18,2)` | Yes | | Comparative column figure if printed on same statement |
| `normalized_amount` | `NUMERIC(18,2)` | No | | Effective value incorporating active `manual_overrides` |
| `note_reference` | `VARCHAR(30)` | Yes | | Financial statement note number (e.g., `"Note 14"`) |

---

## 4. `yoy_financial_analyses`

| Field | PostgreSQL Type | Nullable | Description |
|---|---|---|---|
| `id` | `UUID` | No | PK |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` |
| `prior_filing_id` | `UUID` | No | FK -> `financial_statement_filings(id)` |
| `current_filing_id` | `UUID` | No | FK -> `financial_statement_filings(id)` |
| `canonical_account_id` | `UUID` | Yes | FK -> `coa_canonical_accounts(id)` |
| `ratio_or_metric_code` | `VARCHAR(50)` | Yes | e.g., `GROSS_MARGIN_PCT`, `INVENTORY_DAYS`, `COS_TO_REVENUE_PCT` |
| `prior_amount` | `NUMERIC(18,2)` | Yes | Prior year balance/metric |
| `current_amount` | `NUMERIC(18,2)` | Yes | Current year balance/metric |
| `absolute_change` | `NUMERIC(18,2)` | Yes | `current_amount - prior_amount` |
| `percent_change` | `NUMERIC(9,4)` | Yes | `NULL` when `prior_amount == 0` (never divides by zero) |
| `anomaly_flag` | `BOOLEAN` | No | Flagged by deterministic variance threshold |
| `calculation_run_id` | `UUID` | No | FK -> `calculation_runs(id)` |
