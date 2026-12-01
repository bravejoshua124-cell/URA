# EFRIS Invoices, Line Items & Payroll Transactions

Covers fiscalized EFRIS sales/purchases, VAT category classification rules, and PAYE employment records.

---

## 1. `efris_invoices`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Fiscal invoice header ID |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source EFRIS export |
| `direction` | `VARCHAR(15)` | No | `SALE`, `PURCHASE` | Taxpayer perspective |
| `fiscal_document_number` | `VARCHAR(80)` | No | Unique `(audit_case_id, direction, fiscal_document_number)` | Official EFRIS Fiscal Document Number |
| `invoice_category` | `VARCHAR(40)` | No | `STANDARD`, `CREDIT_NOTE`, `DEBIT_NOTE`, `EXPORT`, `UNKNOWN` | EFRIS document category |
| `issue_date` | `DATE` | Yes | | `NULL` if missing/unparsed (never defaulted to `-15`) |
| `accounting_period_id` | `UUID` | Yes | FK -> `accounting_periods(id)` | Resolved period or `UNKNOWN` bucket |
| `period_resolution_status` | `VARCHAR(25)` | No | `RESOLVED`, `MISSING_OR_AMBIGUOUS` | Explicit period integrity state |
| `seller_counterparty_id` | `UUID` | Yes | FK -> `canonical_counterparties(id)` | Resolved seller (if TIN/confirmed) |
| `buyer_counterparty_id` | `UUID` | Yes | FK -> `canonical_counterparties(id)` | Resolved buyer (if TIN/confirmed) |
| `seller_tin_raw` | `VARCHAR(20)` | Yes | | Verbatim Seller TIN |
| `seller_name_raw` | `TEXT` | Yes | | Verbatim Seller Legal Name |
| `buyer_tin_raw` | `VARCHAR(20)` | Yes | | Verbatim Buyer TIN |
| `buyer_name_raw` | `TEXT` | Yes | | Verbatim Buyer Name |
| `net_amount` | `NUMERIC(18,2)` | No | | Tax-exclusive net invoice total |
| `vat_amount` | `NUMERIC(18,2)` | No | | Total VAT charged/incurred |
| `led_payable` | `NUMERIC(18,2)` | No | Default `0.00` | Local Excise Duty if applicable |
| `device_no` | `VARCHAR(60)` | Yes | | EFD / EFRIS device identifier |

---

## 2. `efris_invoice_lines`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Line item identifier |
| `efris_invoice_id` | `UUID` | No | FK -> `efris_invoices(id)` | Parent fiscal invoice |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Exact spreadsheet row/sheet locator |
| `raw_item_name` | `TEXT` | No | | Verbatim item description |
| `raw_goods_category` | `TEXT` | Yes | | EFRIS UNSPSC / Goods Category string |
| `canonical_product_id` | `UUID` | Yes | FK -> `canonical_products(id)` | Confirmed canonical product (`NULL` until confirmed/exact) |
| `tax_category_raw` | `VARCHAR(40)` | Yes | | Raw `Tax Category Cd` from file |
| `tax_category_canonical` | `VARCHAR(30)` | No | `STANDARD_18`, `ZERO_RATED`, `EXEMPT`, `DEEMED`, `UNKNOWN_TAX_CATEGORY` | Never defaults unknown codes to `EXEMPT` |
| `quantity` | `NUMERIC(20,6)` | Yes | | Raw or derived quantity (`NULL` if absent and uncomputable) |
| `unit_price` | `NUMERIC(20,6)` | Yes | | Raw or derived unit price |
| `quantity_is_derived` | `BOOLEAN` | No | Default `FALSE` | `TRUE` only if derived from `net_amount / unit_price` |
| `net_amount` | `NUMERIC(18,2)` | No | | Line net amount |
| `vat_amount` | `NUMERIC(18,2)` | No | | Line VAT amount |

---

## 3. `payroll_records`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Monthly employee payroll row |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source PAYE return/payroll |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Exact sheet/row locator |
| `accounting_period_id` | `UUID` | Yes | FK -> `accounting_periods(id)` | Payroll month |
| `period_resolution_status` | `VARCHAR(25)` | No | `RESOLVED`, `MISSING_OR_AMBIGUOUS` | Period integrity state |
| `employee_tin_raw` | `VARCHAR(20)` | Yes | | Verbatim Employee TIN (`NULL` flagged in `validation_issues`) |
| `employee_name_raw` | `TEXT` | No | | Verbatim employee name |
| `employer_tin_raw` | `VARCHAR(20)` | Yes | | Verbatim employer TIN |
| `employer_name_raw` | `TEXT` | No | | Verbatim employer name |
| `canonical_employer_id` | `UUID` | Yes | FK -> `canonical_counterparties(id)` | Resolved employer entity |
| `basic_salary` | `NUMERIC(18,2)` | No | Default `0.00` | Base salary component |
| `taxable_allowances_total` | `NUMERIC(18,2)` | No | Default `0.00` | Sum of housing, transport, medical, leave, overtime, MTRV, domestic benefits |
| `benefits_breakdown_json` | `JSONB` | No | | Exact decimal-string map of individual benefit fields |
| `reported_gross_income` | `NUMERIC(18,2)` | No | | Immutable reported gross total income from file |
| `recomputed_gross_income` | `NUMERIC(18,2)` | No | | `basic_salary + taxable_allowances_total` |
| `gross_discrepancy` | `NUMERIC(18,2)` | No | | `recomputed_gross_income - reported_gross_income` |
| `paye_deducted` | `NUMERIC(18,2)` | No | Default `0.00` | PAYE withheld/remitted per schedule |
