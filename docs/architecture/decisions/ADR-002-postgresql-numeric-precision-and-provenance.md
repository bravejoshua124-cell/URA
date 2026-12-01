# ADR-002: PostgreSQL Decimal Precision & 5-Stage Data Lineage

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
Legacy TypeScript engines used floating-point `number` values, mutated extracted gross income in-place, defaulted blank VAT categories to `Exempt`, and fabricated missing dates (`-15`, `2024`, `2026`). Audit defensibility requires strict immutability and exact monetary arithmetic.

## Decision
1. Persist all monetary amounts in PostgreSQL `NUMERIC(18,2)` and quantities/unit prices/rates in `NUMERIC(20,6)` / `NUMERIC(9,6)`, mapped end-to-end to Python `decimal.Decimal`.
2. Enforce a strict 5-stage lineage model: `RAW` -> `EXTRACTED` -> `VALIDATED` -> `NORMALIZED` -> `CALCULATED`.
3. Every `extracted_fields` row anchors to an immutable `document_locations` record (`sheet_name`/`row_index`/`cell_ref` or `page_number`/`bbox_json`).
4. Investigator edits never overwrite extracted data; they append to `manual_overrides` referencing the original `extracted_field_id`.
5. Missing dates stay `NULL` (`MISSING_OR_AMBIGUOUS`) and unrecognized VAT codes stay `UNKNOWN_TAX_CATEGORY`.

## Consequences
- Complete traceability from any audit finding figure back to the exact PDF coordinate or Excel cell.
- Slightly higher schema normalization than flat tables, repaid by unambiguous audit defensibility and zero silent data corruption.
