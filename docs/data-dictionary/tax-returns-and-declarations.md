# Tax Returns, Computations & WHT Declarations

Covers webform returns (`VAT-10`, `ITR DT-101`, `PAYE`, `WHT`), Tax Computation schedules, and WHT certificates.

---

## 1. `tax_returns`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Return header identifier |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `accounting_period_id` | `UUID` | No | FK -> `accounting_periods(id)` | Return tax period |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Webform PDF/Excel file |
| `tax_head` | `VARCHAR(20)` | No | `VAT`, `ITR`, `PAYE`, `WHT`, `PRESUMPTIVE` | Tax head |
| `return_form_code` | `VARCHAR(30)` | No | e.g., `VAT-10`, `DT-101`, `PAYE-MONTHLY`, `WHT-RETURN` | Official URA form code |
| `filing_type` | `VARCHAR(20)` | No | `ORIGINAL`, `AMENDED`, `ASSESSMENT` | Distinguishes original vs amended filings |
| `filing_date` | `DATE` | Yes | | Submission date (`NULL` if absent on source) |
| `acknowledgement_no` | `VARCHAR(80)` | Yes | | URA eTax acknowledgement / PRN / submission reference |
| `declared_tax_payable` | `NUMERIC(18,2)` | Yes | | Net tax payable per return |
| `declared_tax_credit` | `NUMERIC(18,2)` | Yes | | Net credit / loss carried forward per return |
| `validation_status` | `VARCHAR(25)` | No | `VALIDATED`, `HAS_WARNINGS`, `INCOMPLETE` | Return completeness status |

---

## 2. `tax_return_lines`

| Field | PostgreSQL Type | Nullable | Description |
|---|---|---|---|
| `id` | `UUID` | No | PK |
| `tax_return_id` | `UUID` | No | FK -> `tax_returns(id)` |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` |
| `box_code` | `VARCHAR(40)` | No | Official form line/box identifier (e.g., `VAT_BOX_50`, `ITR_GROSS_TURNOVER`) |
| `box_label` | `TEXT` | No | Exact form label |
| `raw_value_text` | `TEXT` | Yes | Unparsed raw cell/PDF text |
| `declared_amount` | `NUMERIC(18,2)` | Yes | Exact declared `Decimal` figure |
| `tax_category_status` | `VARCHAR(30)` | No | `DECLARED`, `OVERRIDDEN`, `UNVERIFIED` |

---

## 3. `tax_computation_adjustments`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Computation adjustment line |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `tax_return_id` | `UUID` | Yes | FK -> `tax_returns(id)` | Linked ITR return if applicable |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Supporting tax computation schedule |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Page/cell locator |
| `adjustment_type` | `VARCHAR(30)` | No | `ADD_BACK`, `DEDUCTION`, `CAPITAL_ALLOWANCE`, `LOSS_BROUGHT_FORWARD` | Bridge direction |
| `description` | `TEXT` | No | | Adjustment item (e.g., `Depreciation Add-Back`, `Wear & Tear Class II`) |
| `claimed_amount` | `NUMERIC(18,2)` | No | | Taxpayer claimed amount |
| `verified_amount` | `NUMERIC(18,2)` | Yes | | Investigator/rule verified amount |
| `statutory_reference` | `VARCHAR(120)` | Yes | | Statutory section reference |

---

## 4. `wht_certificates`

| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | WHT certificate identifier |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source certificate/schedule |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Exact locator |
| `certificate_number` | `VARCHAR(80)` | Yes | Partial unique `(audit_case_id, certificate_number)` | Official URA WHT certificate number |
| `direction` | `VARCHAR(20)` | No | `WITHHELD_BY_TAXPAYER`, `SUFFERED_BY_TAXPAYER` | Agent obligation vs tax credit |
| `withholding_agent_id` | `UUID` | Yes | FK -> `canonical_counterparties(id)` | Payer withholding tax |
| `payee_counterparty_id` | `UUID` | Yes | FK -> `canonical_counterparties(id)` | Supplier/recipient |
| `payment_date` | `DATE` | Yes | | Transaction/withholding date |
| `accounting_period_id` | `UUID` | Yes | FK -> `accounting_periods(id)` | Period of certificate |
| `gross_payment_amount` | `NUMERIC(18,2)` | No | | Gross invoice/payment base |
| `wht_rate` | `NUMERIC(9,6)` | No | | Rate applied (e.g., `0.060000`, `0.150000`) |
| `wht_amount` | `NUMERIC(18,2)` | No | | Tax withheld |
| `income_type` | `VARCHAR(60)` | Yes | `GOODS_SERVICES`, `WHT_VAT`, `PROFESSIONAL_FEES`, `RENT`, `MANAGEMENT_FEES`, `DIVIDENDS`, `INTEREST`, `UNKNOWN` | Nature of payment |
| `claimed_in_tax_return_id` | `UUID` | Yes | FK -> `tax_returns(id)` | Linked return where credit was claimed |
