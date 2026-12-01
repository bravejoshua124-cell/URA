# Provenance, Statutory Rules, Calculation Snapshots & Audit Issues

Covers document coordinates, validation alerts, override logs, rule versioning, snapshot reproducibility, and working paper evidence links.

---

## 1. Provenance & Overrides (`document_locations`, `extracted_fields`, `manual_overrides`)

### `document_locations`
| Field | PostgreSQL Type | Nullable | Constraints / Values |
|---|---|---|---|
| `id` | `UUID` | No | PK |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` |
| `locator_type` | `VARCHAR(20)` | No | `SPREADSHEET_CELL`, `SPREADSHEET_ROW`, `PDF_BBOX`, `CSV_ROW`, `TEXT_SPAN` |
| `sheet_name` | `TEXT` | Yes | Worksheet tab name |
| `page_number` | `INTEGER` | Yes | `>= 1` |
| `row_index` | `INTEGER` | Yes | `>= 1` |
| `column_name` | `TEXT` | Yes | Header name at extraction time |
| `cell_ref` | `VARCHAR(32)` | Yes | e.g., `D42` |
| `bbox_json` | `JSONB` | Yes | `{x0, y0, x1, y1}` PDF bounding box |
| `raw_excerpt` | `TEXT` | Yes | Verbatim surrounding text/row snapshot |

### `manual_overrides`
| Field | PostgreSQL Type | Nullable | Description |
|---|---|---|---|
| `id` | `UUID` | No | PK |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` |
| `extracted_field_id` | `UUID` | No | FK -> `extracted_fields(id)` (immutable original value) |
| `supporting_document_id` | `UUID` | Yes | FK -> `source_documents(id)` |
| `override_reason` | `TEXT` | No | Mandatory investigator justification |
| `previous_value_text` | `TEXT` | Yes | Prior effective value |
| `new_value_text` | `TEXT` | No | Corrected string representation |
| `new_decimal_value` | `NUMERIC(20,6)` | Yes | Parsed exact decimal replacement |
| `new_date_value` | `DATE` | Yes | Parsed date replacement |
| `is_active` | `BOOLEAN` | No | Only one active override per `extracted_field_id` |
| `created_at` | `TIMESTAMPTZ` | No | Append-only audit timestamp |

---

## 2. Statutory Rule Registry (`statutory_rule_sets`, `statutory_rules`)

### `statutory_rules`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Rule version identifier |
| `rule_set_id` | `UUID` | No | FK -> `statutory_rule_sets(id)` | Frozen bundle reference |
| `tax_head` | `VARCHAR(20)` | No | `PAYE`, `VAT`, `WHT`, `CIT`, `TPCA_PENALTY` | Tax head |
| `rule_code` | `VARCHAR(80)` | No | | Stable machine identifier |
| `effective_from` | `DATE` | No | | First effective date |
| `effective_to` | `DATE` | Yes | `CHECK (effective_to IS NULL OR effective_to >= effective_from)` | Last effective date (`NULL` = currently active) |
| `verification_status` | `VARCHAR(30)` | No | `VERIFIED`, `UNVERIFIED`, `PROPOSED_UNENACTED` | Explicit legal verification status |
| `legal_citation` | `TEXT` | No | | Act / Section / Schedule / Gazette reference |
| `parameters_json` | `JSONB` | No | | Exact decimal strings for brackets, rates, thresholds |
| `rounding_mode` | `VARCHAR(25)` | No | Default `'ROUND_HALF_UP'` | Python `decimal` rounding rule |

---

## 3. Calculation Reproducibility (`calculation_runs`, `calculation_snapshots`)

### `calculation_snapshots`
| Field | PostgreSQL Type | Nullable | Description |
|---|---|---|---|
| `id` | `UUID` | No | PK |
| `calculation_run_id` | `UUID` | No | FK -> `calculation_runs(id)` |
| `tax_head` | `VARCHAR(20)` | No | `PAYE`, `VAT`, `WHT`, `CIT`, `INVENTORY` |
| `accounting_period_id` | `UUID` | Yes | FK -> `accounting_periods(id)` |
| `subject_ref` | `TEXT` | Yes | Employee TIN / Supplier TIN / Product ID |
| `input_payload_json` | `JSONB` | No | Exact normalized inputs serialized with string decimals |
| `output_payload_json` | `JSONB` | No | Full computation breakdown |
| `confirmed_exposure_ugx` | `NUMERIC(18,2)` | No | Strictly verified rules + confirmed data |
| `unverified_scenario_exposure_ugx` | `NUMERIC(18,2)` | No | Separated exposure using unverified rules or estimates |
| `fact_classification` | `VARCHAR(35)` | No | `CONFIRMED_OBSERVED`, `DERIVED_FROM_CONFIRMED`, `ESTIMATED_INSUFFICIENT_EVIDENCE` |

---

## 4. Audit Findings & Working Papers (`audit_issues`, `audit_evidence_links`, `working_paper_exports`)

### `audit_issues`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Audit issue ID |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `issue_ref` | `VARCHAR(40)` | No | Unique `(audit_case_id, issue_ref)` | Human-readable finding ID (e.g., `ISS-VAT-001`) |
| `tax_head` | `VARCHAR(20)` | No | `VAT`, `CIT`, `PAYE`, `WHT`, `INVENTORY`, `FINANCIALS` | Primary domain |
| `title` | `TEXT` | No | | Concise audit finding headline |
| `narrative` | `TEXT` | No | | Detailed factual & analytical finding statement |
| `statutory_basis` | `TEXT` | Yes | | Applicable Ugandan statutory section |
| `quantified_exposure_ugx` | `NUMERIC(18,2)` | Yes | | Quantified amount (`NULL` if qualitative only) |
| `exposure_status` | `VARCHAR(30)` | No | `CONFIRMED_COMPUTED`, `ESTIMATED_REQUIRES_DOCS`, `UNVERIFIED_RULE_DEPENDENT`, `QUALITATIVE_RISK` | Certainty classification |
| `lifecycle_status` | `VARCHAR(30)` | No | `DRAFT`, `UNDER_REVIEW`, `SUBSTANTIATED`, `INCLUDED_IN_REPORT`, `DISMISSED` | Single-user investigation status |

### `audit_evidence_links`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Evidence graph edge |
| `audit_issue_id` | `UUID` | No | FK -> `audit_issues(id)` | Linked finding |
| `evidence_type` | `VARCHAR(35)` | No | `SOURCE_DOCUMENT`, `EXTRACTED_FIELD`, `RECONCILIATION_VARIANCE`, `CALCULATION_SNAPSHOT`, `STOCK_RECONSTRUCTION`, `INVESTIGATOR_NOTE` | Polymorphic anchor discriminator |
| `source_document_id` | `UUID` | Yes | FK -> `source_documents(id)` | Origin document |
| `document_location_id` | `UUID` | Yes | FK -> `document_locations(id)` | Exact page/cell locator |
| `reconciliation_variance_id` | `UUID` | Yes | FK -> `reconciliation_variances(id)` | Linked discrepancy row |
| `calculation_snapshot_id` | `UUID` | Yes | FK -> `calculation_snapshots(id)` | Linked tax computation |
| `stock_reconstruction_id` | `UUID` | Yes | FK -> `stock_reconstructions(id)` | Linked inventory reconstruction |
| `caption` | `TEXT` | No | | Working-paper exhibit caption |
