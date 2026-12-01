# Reconciliation & Entity Resolution Engine Design

**Scope:** Deterministic cross-source reconciliations, Year-on-Year analytical procedures, and non-destructive Counterparty & Product identity resolution.

---

## 1. Non-Destructive Identity Resolution Architecture

A core principle of this platform is: **Never merge counterparties or products based solely on similar names.**

### 1.1 Counterparty Identity Resolution (Suppliers, Customers, Employers, WHT Agents)
1. **Exact TIN Anchor (Auto-Link Eligible with Verification):**
   - Clean 10-digit URA TINs matching across EFRIS, VAT schedules, WHT certificates, or PAYE returns link to the same `canonical_counterparties` record (`link_status = 'EXACT_TIN_MATCH'`), provided names are not contradictory (severe name contradiction raises a `TIN_NAME_MISMATCH` validation alert for review).
   - Government entities match against `government_entity_registry` (reusing `APPROVED_GOVERNMENT_ENTITIES` TIN + official name rules).
2. **Name-Only Similarity (Candidate Queue Only):**
   - Missing-TIN or variant-named counterparties are compared using normalized legal tokens (stripping `Ltd`, `Limited`, `(U)`) + trigram similarity.
   - Output is written **only** to `counterparty_match_candidates` (`decision_status = 'PROPOSED'`).
   - Only explicit investigator confirmation creates a `counterparty_aliases` link (`MANUAL_CONFIRMED`).

### 1.2 Product Identity Resolution (Purchases <-> Sales <-> Stock)
Reusing and hardening `fuzzyItemMatcher.ts` token/specification logic:
1. **Exact Normalized Key (`EXACT_NORMALIZED`):** Identical SKU/item code or exact standardized unit-normalized description (with matching specifications).
2. **Heuristic Candidate Generation (`PROPOSED`):**
   - Standardizes Ugandan packaging/units (`kg`, `l`, `mm`, `m`, `gauge`, `bag`, `jerrycan`, `ctn`, `box`).
   - Detects **specification conflicts** (e.g., `50kg` vs `25kg` or `1kg` vs `20x1kg` pack discrepancy—explicitly fixing the earlier `Lugazi Sugar 1 Kg in 20 Kg Bag` vs `LUGAZI PACKED SUGAR 20*1KG` multi-pack parsing pitfall by modeling both **pack count** and **unit net weight** as structured spec tokens!).
   - All fuzzy matches (even 95% score) land in `product_match_candidates` as `PROPOSED` until confirmed or rejected by the investigator, preventing silent wrong-product margin distortions.

---

## 2. Core Reconciliation Modules

All reconciliations execute inside `reconciliation_runs`, produce typed `reconciliation_variances` rows, and strictly separate **observed statutory figures** from **derived/estimated adjustments**.

### 2.1 Tri-Way Revenue & Cost Reconciliation (`EFRIS` vs `VAT-10` vs `ITR / Audited FS`)
Unlike legacy `triWayEngine.ts` (which invented `1.08x` ITR turnover and `1.12x` cost multipliers when missing), the target engine behaves strictly on evidence present:

| Comparison Axis | Formula (`Decimal`) | Primary Audit Interpretation | Missing-Source Behavior |
|---|---|---|---|
| **EFRIS Sales vs VAT Return Sales** | `efris_sales - vat_total_sales` (per period & cumulative) | Positive -> EFRIS fiscalized sales omitted from VAT return. Negative -> Declared VAT sales exceed EFRIS (non-fiscalized/manual sales or timing). | If either source missing for period -> emit `INCOMPLETE_SOURCE_COVERAGE`, no variance computed. |
| **VAT Return Sales vs FS / ITR Revenue** | `itr_or_fs_revenue - vat_annual_sales` | Explains turnover gap between financial accounts and cumulative VAT returns (timing, exempt/foreign income, non-VAT supplies, or under-declared VAT). | Evaluated only at annual/matching fiscal-year boundary; **never** allocates annual ITR down to fake monthly numbers as confirmed fact. |
| **EFRIS Sales vs FS / ITR Revenue** | `efris_annual_sales - itr_or_fs_revenue` | Identifies fiscalized revenue omitted from Income Tax return / Financial Statements (`suppressed_revenue_indicator`). | Marks `UNEXPLAINED_REVENUE_GAP` if gap exceeds configurable materiality threshold. |
| **VAT Purchases vs EFRIS Purchases** | `vat_claimed_purchases - efris_purchases` | Positive -> Potential non-fiscalized/ineligible input VAT claims (VAT Act S.28 / EFRIS requirement). | Breaks down by supplier TIN to isolate exact unsupported input invoices. |
| **ITR Cost of Sales vs EFRIS/VAT Purchases** | `itr_cogs - (opening_stock + vat_or_efris_purchases - closing_stock)` | Tests whether ITR Cost of Sales is inflated beyond documented purchases adjusted for Balance Sheet inventory movement. | If BS Opening/Closing stock is missing, flags `COGS_STOCK_BRIDGE_INCOMPLETE` instead of assuming zero stock change. |

### 2.2 EFRIS Purchases vs VAT Input Claims & Supplier Risk Analysis
- Reconciles supplier-by-supplier input tax claimed on VAT return schedules against EFRIS purchase invoices received.
- Flags:
  - **Duplicate Fiscal Document Numbers** across periods.
  - **Credit Note / Debit Note Non-Adjustment:** Input VAT claimed on original invoice without offsetting Seller Credit Note deduction.
  - **Disallowed Input Categories:** Passenger vehicles, entertainment, non-business items (`Section 28 VAT Act` flag queue).
  - **Unknown VAT Category Lines:** Isolated into an unresolved bucket (`UNKNOWN_TAX_CATEGORY`) rather than zero-tax/exempt.

### 2.3 Withholding Tax (WHT) Certificate & Return Reconciliation
1. **WHT Suffered by Taxpayer (Tax Credits Claimed):**
   - Matches `wht_certificates` (`SUFFERED_BY_TAXPAYER`) against WHT credits claimed on `VAT-10` (6% WHT VAT) and `ITR DT-101` (advance WHT income tax credits).
   - Flags unsubstantiated WHT credits (claimed in return with no certificate) and duplicate certificate numbers.
2. **WHT Withheld by Taxpayer (Agent Obligation):**
   - Cross-checks qualifying expense lines in Financial Statements / Trial Balance / EFRIS Purchases (professional fees, management fees, rent, contract goods/services over statutory threshold, dividends/interest) against `WHT` returns filed and paid.
   - Identifies **Potential Unwithheld WHT Exposure** (flagging expense lines lacking corresponding WHT certificates/remittance).

### 2.4 Payroll & Secondary Employment Reconciliation
Ported and hardened from `payeEngine.ts` + `employerCompliance.ts`:
- Recomputes `recomputed_gross = basic_salary + sum(taxable_allowances_and_benefits)` without mutating `reported_gross_income`.
- Groups `payroll_records` by `(employee_tin_raw, accounting_period_id)` across all loaded employers.
- For concurrent multi-employer months (`distinct_employers >= 2`):
  - Determines Primary Employer using explicit precedence: (1) `APPROVED_GOVERNMENT_ENTITIES` match (`GOVERNMENT_EMPLOYER_PRIORITY`), (2) highest concurrent gross pay (`HIGHEST_CONCURRENT_GROSS`), (3) explicit investigator override (`INVESTIGATOR_CONFIRMED`).
  - Evaluates Secondary Employer withholding against effective-dated secondary PAYE rules (`compute_statutory_secondary_paye`) and computes `paye_shortfall = max(0, expected_secondary_paye - actual_paye_remitted)`.
  - Flags missing Employee TINs (`MISSING_TIN_CANNOT_LINK`) in `validation_issues` rather than discarding silently.

### 2.5 Year-on-Year (YoY) Financial & Margin Movement Engine
Compares aligned `financial_statement_filings` across consecutive fiscal years:
- **Horizontal & Vertical Analysis:** Computes absolute UGX change, `% change`, and `% of Revenue` for all canonical Income Statement and Balance Sheet lines.
- **Unusual Movement Triggers (Configurable Rules):**
  - Revenue drop alongside rising Cost of Sales (`Margin Compression Alert`).
  - Inventory surge/collapse inconsistent with gross margin or EFRIS purchase volume.
  - Sharp spikes in related-party/management fees, bad debts, provisions, or unexplained payables.
  - Operating expense categories growing >2x revenue growth rate.
- Output rows link directly to both prior and current `financial_statement_lines` (`document_location_id`) so every anomaly is click-to-verify.
