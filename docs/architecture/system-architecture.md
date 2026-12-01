# System Architecture — URA Tax Audit Intelligence Platform

**Phase:** 0 (Architecture & Design Specification)
**Target Workspace:** `D:\Documents\APP\URA` (`bravejoshua124-cell/URA`)
**Product Classification:** Single-user, local-first tax audit and investigation workstation
**Architectural Style:** Modular Monolith (React + TypeScript SPA, Python + FastAPI API & Deterministic Engines, PostgreSQL, Private Local Document Vault)

---

## 1. Existing Repository Assessment & Reusable Logic Inventory

### 1.1 Inspected Repository Baseline (`bravejoshua124-cell/URA`)
Inspection of the upstream GitHub repository (`main` and `implementation/phase-1-integrity` at commit `f90ab88`, following initial commit `28268f2`) and the active local workspace reveals a client-only Vite + React 19 + TypeScript application (`package.json`: `react`, `react-dom`, `lucide-react`, `motion`, `papaparse`, `xlsx`, `@google/genai`, `@tailwindcss/vite`, `@playwright/test`).

> **Workspace State Note:** Prior to Phase 0, the local sandbox workspace was stripped of legacy UI/engine source modules in preparation for redesign, leaving the Vite/Tailwind starter (`src/App.tsx`, `src/main.tsx`, `src/index.css`, `index.html`, `package.json`, `tsconfig.json`, `metadata.json`). Upstream reference `f90ab88` remains the canonical historical reference for reusable domain rules.

### 1.2 Existing Functionality & Reusable Domain Logic
From the upstream codebase (`f90ab88`), the following domain patterns and Uganda tax heuristics are worth preserving and porting into deterministic Python backend modules:

| Upstream Module | Reusable Domain Logic | Target Domain Module |
|---|---|---|
| `src/utils/payeEngine.ts` | Progressive Uganda monthly PAYE schedules (pre-July 2026 zero-rate UGX 235,000; post-July 2026 schedule at UGX 335,000), secondary employment flat/fixed rate switch (`01/04/2026`: 30%/40% rule), basic salary + taxable allowances/benefits sum reconciliation (`housingAllowance`, `housingBeneficialAmount`, `otherTaxAllowance*`, `mtrvBeneficialAmount`, `domesticServiceBeneficialAmount`) | `tax_engine.paye` + `statutory_rules` registry |
| `src/utils/employerCompliance.ts` | Primary vs. secondary employer identification across concurrent months; employer-level secondary withholding shortfall aggregation | `reconciliation.paye_secondary` |
| `src/data/governmentEntities.ts` | Curated Ugandan MDA, local government, public university, and hospital registry (`APPROVED_GOVERNMENT_ENTITIES`) with TIN/name matching | `identity_resolution.government_registry` |
| `src/utils/efrisParser.ts` | Header normalization heuristics for URA EFRIS Excel/CSV exports (`Net Amount Ugx`, `Tax Amount Ugx`, `VAT Amount`, `LED Payable`, `Fisical Document Number`, `Tax Category Cd`, buyer/seller TINs) | `ingestion.parsers.efris` |
| `src/utils/fuzzyItemMatcher.ts` | Unit/packaging standardization (`kg`, `l`, `mm`, `m`, `gauge`, `bag`, `jerrycan`, `ctn`, `box`), numeric spec conflict detection (`50kg` vs `25kg`), and Uganda trade synonym clusters (`diesel`/`ago`, `sugar`/`cane`, etc.) | `inventory.product_matching` (candidate generation only) |
| `src/utils/salesPurchaseEngine.ts` & `triWayEngine.ts` | Core VAT concepts (Standard 18%, Zero-Rated, Exempt, Section 28 Disallowed Input VAT, 6% WHT VAT) and Tri-Way Variance matrix (`EFRIS` vs `VAT Return` vs `ITR`) | `reconciliation.tri_way` + `tax_engine.vat` |
| `src/utils/salesPurchaseExport.ts` & `exportUtils.ts` | Audit-ready Excel/CSV schedule layouts (per-employee-month rows, URA Domestic Taxes headers) | `reporting.working_papers` |

### 1.3 Critical Limitations Identified in Legacy Implementation
Every limitation below directly informs the target architecture and critical data principles:

1. **Client-Only Execution & Volatile State:** All parsing, tax calculation, and audit flagging ran in browser memory with sample TypeScript arrays (`samplePayeData.ts`, `sampleSalesPurchaseData.ts`) and `localStorage` (`ura_item_price_database_v1`). No relational persistence, no document vault, no audit case history.
2. **Silent VAT Classification Distortion (`efrisParser.ts`):** Unknown/blank `Tax Category Cd` with `taxVal === 0` silently defaulted to `Exempt (03)`. Under Ugandan VAT law, misclassifying unverified zero-tax lines as exempt distorts exempt ratios and input tax apportionment.
3. **Fabricated Dates & Quantities (`efrisParser.ts`, `payeEngine.ts`):** Missing dates silently fabricated day `-15` or fallback year `2024` / `2026`; missing quantities silently defaulted to `1` and copied `netAmount` to `unitPrice`.
4. **Speculative Hardcoded Ratios (`triWayEngine.ts`):** When ITR or VAT figures were absent, legacy code multiplied reference sales by `1.08`, cost of sales by `1.12`, purchases by `0.75`, and penalties by a flat `0.20`, blending estimates seamlessly with declared statutory figures.
5. **Silent In-Place Mutation (`payeEngine.ts`):** `grossTotalIncome` in `cleanRecords` was overwritten with the recomputed sum rather than preserving immutable raw extracted values alongside validated/normalized layers.
6. **Auto-Merging by Fuzzy Name Similarity (`fuzzyItemMatcher.ts`):** Item descriptions exceeding a 75% similarity threshold were automatically merged into unified item comparisons without human confirmation.
7. **Floating-Point Arithmetic & Hardcoded Statutes:** IEEE-754 JavaScript `number` arithmetic (`Math.round`) risked rounding drift, and tax rules were hardcoded directly inside engine conditionals with no verification status or audit snapshot pinning.
8. **Missing Core Audit Capabilities:** No webform return extractor (ITR/VAT/WHT PDFs/Excel), no financial statement normalizer (Balance Sheet & Income Statement), no Year-on-Year (YoY) analytical procedures, no WHT certificate reconciliation, no corporate income tax computation engine, no inventory conservation / stock reconstruction, and no immutable working-paper provenance.

---

## 2. Product Boundaries & Non-Goals

### 2.1 Strictly Single-User, Local-First Workstation
This system is built exclusively for **one local investigator** operating on `localhost` (`127.0.0.1`).

**Explicitly Excluded (Anti-Requirements):**
- No login screen, password hashing, JWT/session auth, OAuth, or SSO.
- No user accounts table, roles, RBAC, permissions matrix, officer assignments, or multi-user approval queues.
- No cloud multi-tenancy, SaaS telemetry, or default external API transmissions of taxpayer files.
- No microservices, message brokers (Kafka/RabbitMQ), or container orchestration clusters.

---

## 3. Target System Architecture (Modular Monolith)

```
+-----------------------------------------------------------------------------------+
|                         BROWSER WORKSTATION (localhost:5173/3000)                 |
|  React 19 + TypeScript + Tailwind CSS v4 (Impeccable Operate Mode + Swiss Dense)  |
|  Modules: Case Hub | Vault & Extraction | Financials & YoY | EFRIS & VAT | PAYE   |
|           WHT Certs | Inventory & Pricing | Tax Exposure | Working Papers         |
+-----------------------------------------+-----------------------------------------+
                                          | HTTP / JSON / Multipart (127.0.0.1:8000)
                                          v
+-----------------------------------------------------------------------------------+
|                     FASTAPI MODULAR MONOLITH (127.0.0.1:8000)                     |
|  API Layer: Thin Routers, Pydantic v2 Schemas, Request Validation, Streaming Export|
|                                                                                   |
|  +--------------------------- DOMAIN PACKAGES ---------------------------------+  |
|  | 1. cases          | Taxpayer master, AuditCase lifecycle, AccountingPeriods |  |
|  | 2. ingestion      | Classifier, Webform/Excel/CSV/PDF parsers, Provenance   |  |
|  | 3. financials     | Statement extractor, CoA mapper, YoY & Ratio engine     |  |
|  | 4. returns        | ITR (DT-101), VAT-10, PAYE, WHT returns & WHT certs     |  |
|  | 5. efris          | Invoice/line-item store, category integrity, LED/notes  |  |
|  | 6. resolution     | Non-destructive Counterparty & Product candidate review |  |
|  | 7. reconciliation | Tri-Way, VAT Input vs EFRIS, WHT, PAYE Secondary        |  |
|  | 8. inventory      | Unit normalization, Price/Margin intelligence, Stock rec|  |
|  | 9. rules_registry | Effective-dated Ugandan statutory rules & verification  |  |
|  | 10. tax_engines   | Decimal PAYE, VAT, WHT, Corp Tax + Snapshots            |  |
|  | 11. audit_issues  | Issue lifecycle, Evidence graph, Working Paper exports  |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  Optional Opt-In AI Adapter (Disabled by Default; local-model or explicit consent)|
+---------------------------+-----------------------------------+-------------------+
                            | psycopg / SQLAlchemy 2.x          | Content-Addressed
                            v                                   v Filesystem I/O
+---------------------------------------+     +-------------------------------------+
|     POSTGRESQL 16+ (127.0.0.1:5432)   |     |   PRIVATE LOCAL DOCUMENT VAULT      |
|  - Strict relational schemas          |     |   ~/.ura-audit-vault/               |
|  - NUMERIC(18,2)/(20,6) Decimal math  |     |   ├─ blobs/<sha256[0:2]>/<sha256>   |
|  - Immutable raw vs normalized layers |     |   ├─ derived/ (OCR text, previews)  |
|  - Calculation snapshots & evidence   |     |   └─ exports/ (working papers)      |
+---------------------------------------+     +-------------------------------------+
```

### 3.1 Module Dependency Rules (Strict Monolith Boundaries)
- **Dependency Direction:** `api` -> `domain_service` -> `repositories` -> `db_models`.
- **Cross-Domain Communication:** Domains never import another domain's private ORM queries or mutate another domain's tables directly. Cross-domain orchestration occurs via service interfaces or clean read DTOs (for example, `reconciliation` reads canonical DTOs from `returns`, `efris`, and `financials`; `tax_engines` reads only `rules_registry` and canonical inputs, writing immutable `calculation_snapshots`).
- **Deterministic Core Isolation:** All calculation engines (`financials`, `reconciliation`, `inventory`, `tax_engines`) must be pure Python modules operating on `decimal.Decimal` DTOs with zero HTTP, database, or AI dependencies so they can be exhausted by Pytest unit and golden-dataset tests.

### 3.2 Backend Technology Stack
- **API Framework:** FastAPI + Uvicorn bound strictly to `127.0.0.1`
- **Validation & DTOs:** Pydantic v2 (`Decimal` serialization as exact strings/numeric with explicit scale)
- **Persistence & Migrations:** SQLAlchemy 2.0 (typed mappings) + Alembic + `psycopg` v3
- **Data Processing:** Python `decimal.Decimal`, `openpyxl`, `pandas` / `polars` (ingestion shaping only; final monetary math cast to `Decimal`), `pypdf` / `pdfplumber` (layout-aware table/coordinate extraction for webform returns & audited financial PDFs)
- **Working Paper Generation:** `openpyxl` (multi-tab audit schedules with formula traceability) and `weasyprint` or HTML-to-PDF working paper rendering
- **Testing:** `pytest` + `pytest-cov` + PostgreSQL test fixtures + `hypothesis` (property tests for decimal conservation & bracket boundaries)

---

## 4. Data Lineage Architecture (5-Stage Immutability Pipeline)

Every piece of taxpayer data flows through five strictly separated states—never collapsing raw evidence into calculated assumptions:

```
[1. RAW]           Immutable file in Local Vault (SHA-256) + unparsed raw cell/text capture
   |
   v
[2. EXTRACTED]     Typed row/field extracted with exact SourceLocator (sheet/page/row/col/bbox)
   |
   v
[3. VALIDATED]     Rule-checked against schema/periods/categories; issues logged, NEVER silently fixed
   |
   v
[4. NORMALIZED]    Mapped via explicit Confirmation Ledger (CoA, Canonical Product/Counterparty, UoM)
   |               & explicit Investigator Overrides (retaining FK to original EXTRACTED value)
   v
[5. CALCULATED]    Deterministic engine outputs tied to CalculationRun + StatutoryRuleSetVersion + Snapshot
```

---

## 5. Frontend Design Principles (Impeccable `Operate` Mode & UI/UX Pro Max)

Because this is a **data-intensive tax audit workstation**, the React + TypeScript UI follows **Impeccable (`Operate` mode)** and **UI/UX Pro Max (Dense Dashboard, Density 8/10, Swiss Minimalist)** standards:

1. **Mode & Aesthetic Restraint (`Operate` Mode):**
   - The tool disappears into the investigative task: restrained neutral surfaces (`#F8FAFC` canvas, `#FFFFFF` primary workspace surface, `#F1F5F9` secondary rail/toolbar layer, `#0F172A` high-contrast primary ink), crisp 1px structural borders (`#E2E8F0` / `#CBD5E1`), and zero decorative glassmorphism, gradient noise, or gratuitous animation.
   - **Typography:** Single workhorse UI sans-serif (`Public Sans` / `Inter` / system stack) on a compact fixed `rem` scale (1.125–1.2 step ratio), paired with `JetBrains Mono` + `font-variant-numeric: tabular-nums` on every monetary amount, TIN, fiscal document ID, percentage, and variance column.
2. **Semantic State & Factuality Discipline:**
   - **Color Semantics Only:** Accent blue (`#1D4ED8`) strictly for primary actions and active navigation; emerald (`#047857`) for verified matches/clean reconciliation; amber (`#B45309`) for unverified rules, timing differences, or `ESTIMATED` metrics; crimson (`#BE123C`) strictly for critical exposure, negative margins, or suppressed declarations.
   - **Fact vs. Estimate Visual Contract:** Every number derived from incomplete evidence, allocations, or unverified legal rules renders an explicit inline provenance/status tag (`OBSERVED`, `ESTIMATED`, `UNVERIFIED RULE`, `USER OVERRIDE`)—never styled identically to confirmed statutory facts.
3. **Dense Audit Ergonomics:**
   - Sticky table headers, virtualized grids for large EFRIS/payroll schedules (10,000+ rows without jank), inline split-pane source-document inspector (clicking any extracted figure highlights its `page/sheet/cell/bbox` origin without leaving the working view), and progressive disclosure instead of modal sprawl.
   - Keyboard-first accessibility (`Tab`, `Escape`, focus-visible rings `>= 2px`, WCAG AA `>= 4.5:1` contrast, `min-height: 24px`/`44px` touch targets, SVG Lucide icons only—zero UI emojis, `prefers-reduced-motion` compliance).
4. **Browser Verification Contract (Phase 1+):**
   - Playwright CLI/MCP automated E2E journeys verifying responsive layouts (`1440x900` workstation & narrower panes), zero console/page errors, table filtering, manual entity resolution confirmation, and working paper downloads.
