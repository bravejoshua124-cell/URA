# Implementation Roadmap & Phase Dependencies

**Governance Rule:** Phase 1 does not begin until Phase 0 architecture and data dictionary documents are reviewed and accepted. Each phase ships with working database migrations, deterministic Pytest coverage, and Playwright browser checks where UI is added.

---

## 1. Phase Sequence & Dependency Graph

```text
Phase 0 (Architecture & Data Dictionary)  [CURRENT]
   │
   ▼
Phase 1 (Foundations: Monolith Skeleton, DB Schema, Local Vault, Statutory Rule Registry)
   │
   ├──► Phase 2 (Document Ingestion: Webform Returns, EFRIS, Payroll, FS Extraction + Provenance UI)
   │       │
   │       ├──► Phase 3 (Identity Resolution + Reconciliation Engines: Tri-Way, VAT/EFRIS, WHT, PAYE, YoY)
   │       │       │
   │       │       └──► Phase 4 (Inventory & Price Intelligence + Stock Movement Reconstruction)
   │       │
   │       └──► Phase 5 (Deterministic Tax Engines: PAYE, VAT, WHT, CIT + Calculation Snapshots)
   │               │
   │               ▼
   └──────► Phase 6 (Audit Issue Lifecycle, Evidence Graph, Working Paper Exports & Backup CLI)
```

---

## 2. Detailed Implementation Phases

### Phase 1 — Core Foundations & Statutory Registry *(Recommended First Milestone)*
- **Deliverables:**
  - Python FastAPI modular monolith package layout (`backend/app/modules/{cases,ingestion,rules_registry,...}`) bound to `127.0.0.1:8000`.
  - PostgreSQL 16+ Alembic initial migrations creating `taxpayers`, `audit_cases`, `accounting_periods`, `source_documents`, `document_locations`, `ingestion_jobs`, `extracted_fields`, `validation_issues`, `manual_overrides`, `statutory_rule_sets`, `statutory_rules`, `calculation_runs`, `calculation_snapshots`.
  - Content-addressed Private Local Vault service (`~/.ura-audit-vault`) with SHA-256 deduplication and path traversal guards.
  - Seeded Statutory Rule Registry distinguishing `VERIFIED` Uganda statutes vs explicitly flagged `UNVERIFIED` / `PROPOSED_UNENACTED` transitions.
  - Minimal React + TypeScript Workstation Shell (`Operate` mode layout: Case Selector, Vault Upload Tray, Source-Document Provenance Drawer, Rule Registry Viewer).
- **Exit Criteria:** Pytest passes vault deduplication, decimal precision, and rule-freezing tests; Playwright confirms Case creation, file upload, and provenance inspection on localhost.

### Phase 2 — Ingestion, Webform Return Extraction & Financial Statements
- **Deliverables:**
  - Deterministic parsers for EFRIS Sales/Purchases (`efrisParser` port with `UNKNOWN_TAX_CATEGORY` & `MISSING_OR_AMBIGUOUS` period safety), Payroll schedules, WHT Certificates, and Excel/PDF Webform returns (`VAT-10`, `ITR DT-101`, `PAYE`, `WHT`).
  - Financial Statement Extractor (Balance Sheet, Income Statement, Tax Computation lines) + Canonical Chart of Accounts mapping & Manual Override ledger.
  - Optional `AI_EXTRACTION_MODE` adapter (`disabled` default; `local_ollama` / explicit `external_opt_in` with strict numeric verbatim verification).
- **Exit Criteria:** Pytest parser fixtures verify zero fabricated dates, zero silent exempt fallbacks, and exact `document_locations` anchors; UI side-by-side extraction & override workbench passes Playwright tests.

### Phase 3 — Counterparty Resolution & Core Reconciliation Engines
- **Deliverables:**
  - Non-destructive Counterparty Candidate Queue (`PROPOSED` -> `CONFIRMED`/`REJECTED`) + `government_entity_registry`.
  - Tri-Way Reconciliation (`EFRIS` vs `VAT-10` vs `ITR/FS`), EFRIS Purchase vs VAT Input analysis, WHT Certificate & Expense reconciliation, PAYE Secondary Employment engine, and YoY Financial & Ratio Analysis engine.
- **Exit Criteria:** Pytest golden tests verify zero silent ratio/multiplier fabrication when ITR/VAT inputs are incomplete; Playwright tests full candidate confirmation and reconciliation drill-down.

### Phase 4 — Product Matching, Price Intelligence & Stock Reconstruction
- **Deliverables:**
  - Multi-factor pack/unit parser (`20*1kg`, `1kg in 20kg bag`), non-destructive `product_match_candidates` confirmation workbench, and `product_unit_conversions` ledger.
  - Weighted unit cost vs selling price margins, below-cost alerts, and evidence-gated `stock_reconstructions` engine (`SUFFICIENT_EVIDENCE` vs `INSUFFICIENT_NO_OPENING_STOCK` / `PARTIAL_UOM_GAPS`).
- **Exit Criteria:** Pytest conservation & multi-pack tests (`Lugazi Sugar` test case) pass; UI clearly distinguishes `OBSERVED` vs `ESTIMATED` metrics.

### Phase 5 — Full Tax Computation Engines & Snapshot Reproducibility
- **Deliverables:**
  - Pure `Decimal` engines for PAYE, VAT, WHT, and CIT computation schedules producing immutable `calculation_snapshots` with `confirmed_exposure_ugx` vs `unverified_scenario_exposure_ugx` separation.
  - Deterministic replay verification CLI/endpoint confirming identical hashes across reruns.
- **Exit Criteria:** Hypothesis property tests + statutory golden-vector tests achieve 100% pass rate; zero `float` operations in tax modules.

### Phase 6 — Audit Issues, Working Papers & Backup/Recovery Polish
- **Deliverables:**
  - Audit Issue lifecycle manager (`DRAFT` -> `SUBSTANTIATED` -> `INCLUDED_IN_REPORT`), clickable Evidence Graph linking findings back to source document pages/cells and calculation snapshots.
  - Multi-tab Excel (`openpyxl`) & PDF working paper pack generator stored in Vault exports.
  - `ura-backup` and `ura-restore --verify` scripts covering atomic `pg_dump` + vault blob snapshots.
- **Exit Criteria:** End-to-end Playwright workstation suite + full Pytest suite + backup/restore drill verified on clean DB.

---

## 3. Architectural & Execution Risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Inconsistent URA Webform PDF / Excel Layouts** across filing years or custom taxpayer spreadsheets | High | Maintain versioned parser profiles (`parser_version`), preserve raw layouts with `document_locations`, and route unknown layouts to investigator template mapping / manual override instead of silent failure. |
| **Unverified Statutory Changes** (e.g., future-dated 2026 PAYE/secondary changes or discretionary penalties) treated as settled law | High | Enforce `verification_status` on every `statutory_rules` row; separate `confirmed_exposure_ugx` from `unverified_scenario_exposure_ugx` in schema, API, and UI. |
| **UoM & Packaging Ambiguity** breaking product margin and stock reconstruction | Medium-High | Require explicit `product_unit_conversions` confirmation; block quantitative stock totals when UoMs or opening stock are missing (`sufficiency_status`). |
| **Database / Vault Drift** if user backs up DB without blobs (or vice versa) | Medium | Provide unified `ura-backup` / `ura-restore` manifest-verified bundles and startup integrity validation. |
| **PDF Scanned Financial Statements** without embedded text layers | Medium | Detect low text density automatically (`NEEDS_LOCAL_OCR`), support local Tesseract OCR, and require manual verification of OCR-extracted figures. |
