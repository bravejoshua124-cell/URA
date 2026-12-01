# Data Ingestion, Classification & Provenance Pipeline

**Scope:** Deterministic intake, classification, extraction, validation, and normalization of URA webform tax returns, audited financial statements, EFRIS transactions, payroll schedules, WHT certificates, and inventory schedules.

---

## 1. End-to-End Ingestion Workflow

```
Upload File ──► [Stage 1: Vault Capture (RAW)]
                    │  SHA-256 hash, mime verify, immutable blob write
                    ▼
               [Stage 2: Document Classifier]
                    │  Header/layout signature + optional investigator override
                    ▼
               [Stage 3: Deterministic Parser + SourceLocator]
                    │  Excel/CSV cell coords or PDF page + bbox -> extracted_fields
                    ▼
               [Stage 4: Non-Destructive Validator]
                    │  Period check, VAT category check, Balance check -> validation_issues
                    ▼
               [Stage 5: Normalization & Confirmation Ledger]
                       CoA mapping, Canonical Counterparty/Product, Decimal cast
```

---

## 2. Document Type Matrix & Extraction Parsers

| Document Category | Supported Formats | Primary Extraction Mechanism | Anchor / Locator Strategy |
|---|---|---|---|
| **Webform Tax Returns** (`ITR DT-101`, `VAT-10`, `PAYE`, `WHT`) | `.pdf`, `.xlsx`, `.xls`, `.html`, `.xml` | Layout-aware `pdfplumber` label-box anchor parser + `openpyxl` named form templates | `page_number` + `bbox_json` + `box_code` (`Box 50`, `DT101-Line-12`) |
| **Financial Statements & Computations** (Balance Sheet, Income Statement, Notes, Tax Comp) | `.pdf`, `.xlsx`, `.xls`, `.csv` | Multi-column statement table extractor (`Current Year` vs `Comparative Prior Year`) + subtotal consistency checks | `sheet_name` + `cell_ref` or `page_number` + `bbox_json` + `note_reference` |
| **EFRIS Sales & Purchases** | `.xlsx`, `.xls`, `.csv` | Hardened `EfrisParser` (porting column signature map from `efrisParser.ts`, retaining every raw line item) | `sheet_name` + `row_index` + `column_name` + `fiscal_document_number` |
| **WHT Certificates** (`6% WHT VAT`, `6%`/`15%` Income Tax WHT) | `.xlsx`, `.csv`, `.pdf` | Tabular certificate register parser or PDF certificate form extractor | `certificate_number` + `page_number`/`row_index` |
| **Payroll & PAYE Returns** | `.xlsx`, `.xls`, `.csv` | Monthly payroll schedule parser preserving `original_gross` vs component sum (`Basic` + allowances/benefits) | `sheet_name` + `row_index` + `employee_tin_raw` |
| **Stock Sheets / Physical Counts** | `.xlsx`, `.csv`, `.pdf` | Inventory count table parser capturing SKU, raw UoM, quantity, unit cost, total value | `sheet_name` + `row_index` + `cell_ref` |

---

## 3. Strict Data Integrity Rules During Ingestion

### 3.1 Zero Silent Coercion & Period Integrity
- **Missing or Ambiguous Dates/Periods:** If a transaction row or return lacks a resolvable date or period, the parser sets `issue_date = NULL`, `period_resolution_status = 'MISSING_OR_AMBIGUOUS'`, links to the case's synthetic `UNKNOWN` accounting period bucket, and logs a `BLOCKING` or `WARNING` `validation_issues` row (`MISSING_TRANSACTION_DATE`). **Never** default missing days to `-15` or missing years to `2024`/`2026`.
- **Excel Serial Dates & Ambiguous Formats:** Track file-level date convention (`DMY` standard in Uganda vs ISO `YYYY-MM-DD` vs Excel 1900/1904 epoch); flag mixed `MM/DD` vs `DD/MM` ambiguity when day `<= 12` if file convention is undetermined.

### 3.2 VAT Category Integrity (No Unknown -> Exempt Fallback)
Legacy `efrisParser.ts` fell back to `Exempt (03)` whenever `Tax Category Cd` was unmapped and `taxAmount == 0`. Target ingestion strictly enforces:
- `01` / `Standard` / `18%` -> `STANDARD_18`
- `02` / `Zero` / `Export` -> `ZERO_RATED`
- `03` / `Exempt` / `Schedule 2` -> `EXEMPT`
- `Deemed` -> `DEEMED`
- Anything blank, unrecognized, or contradictory (e.g., `tax_category = EXEMPT` while `vat_amount > 0`) -> **`UNKNOWN_TAX_CATEGORY`** + `validation_issues` (`UNKNOWN_VAT_CATEGORY` or `VAT_CATEGORY_TAX_CONTRADICTION`).

### 3.3 Quantity & Unit Price Derivation Discipline
- If `quantity` is missing (`NULL` or `0`) while `net_amount > 0` and `unit_price > 0`, or vice versa, the parser **preserves `NULL`** in `extracted_fields` and records `quantity_is_derived = TRUE` if computed downstream, marking any margin metric using derived quantities as `ESTIMATED_INSUFFICIENT_EVIDENCE` until confirmed.

### 3.4 Balance Sheet, Income Statement & Tax Computation Validation
During `Stage 4 (Validation)`, statement parsers run deterministic mathematical checks without altering extracted numbers:
- `Assets == Equity + Liabilities` (logs `BALANCE_SHEET_OUT_OF_BALANCE` with exact `balance_difference` if non-zero).
- Vertical subtotal verification (`Revenue - Cost of Sales == Gross Profit`; `Gross Profit - Operating Expenses == Operating Profit`).
- Tax computation bridge check (`Accounting Profit + Add-Backs - Deductions - Capital Allowances == Chargeable Income`).

---

## 4. Handling Failed, Scanned, or Semi-Structured PDFs

1. **Text-Layer Check:** `pdfplumber` checks text density per page. If a PDF is a scanned image (`text_chars < 50`), the job flags `NEEDS_LOCAL_OCR` and runs local Tesseract (never sending bytes externally by default).
2. **Optional Opt-In AI Extraction:** Only when the investigator explicitly triggers AI extraction on an unstructured document (and `AI_EXTRACTION_MODE != disabled`):
   - Extracted bounding-box text regions are mapped to strict Pydantic JSON schemas (`ExtractedFinancialTable`, `ExtractedWebformBox`).
   - Returned numbers are verified verbatim against raw PDF text/OCR tokens (`raw_string_value` substring check) to block hallucinated digits.
   - Stored with `extraction_method = 'AI_STRUCTURED_ASSIST'` and `lineage_stage = 'EXTRACTED'` awaiting investigator confirmation before entering `NORMALIZED` tax calculations.
3. **Quarantine Path:** Corrupted/unreadable files fail with `FAILED_QUARANTINED`, preserving the original blob in the vault and surfacing actionable diagnostics rather than partial silent corruption.

---

## 5. Manual Override & Confirmation Workflow

Investigators can fix OCR typos, assign unknown VAT categories, or map an unrecognized financial line label to `coa_canonical_accounts`:
- Every edit inserts a row into `manual_overrides` with `override_reason`, `previous_value_text`, `new_value_text`, and optional supporting document reference.
- Downstream engines read the **effective normalized view** (`COALESCE(active_override, validated_extracted_field)`), while the UI always indicates an overridden badge (`USER OVERRIDE`) with one-click diff back to the raw source cell/PDF crop.
