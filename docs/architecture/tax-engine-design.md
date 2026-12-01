# Tax Engine Design & Statutory Rule Versioning

**Scope:** Deterministic Python (`decimal.Decimal`) tax calculation engines for PAYE, VAT, WHT, and Corporate Income Tax (CIT), governed by an effective-dated, verification-tagged statutory rule registry and immutable calculation snapshots.

---

## 1. Statutory Rule Registry (`statutory_rule_sets` & `statutory_rules`)

### 1.1 Anti-Hallucination Legal Principle
The platform **must never invent Ugandan statutory tax rates, thresholds, penalty percentages, or legal interpretations** and must never silently mix unverified assumptions with verified statutory law.

Every tax rule stored in `statutory_rules` carries:
- `tax_head`: `PAYE` | `VAT` | `WHT` | `CIT` | `TPCA_PENALTY`
- `rule_code`: Stable identifier (e.g., `UG_PAYE_MONTHLY_RESIDENT`, `UG_PAYE_SECONDARY_FLAT`, `UG_VAT_STANDARD_RATE`, `UG_CIT_STANDARD_RATE`, `UG_WHT_GOODS_SERVICES`)
- `effective_from` / `effective_to`: Inclusive effective period dates (using transaction/return period date, never server `now()`)
- `verification_status`:
  - `VERIFIED`: Confirmed against enacted Ugandan statute (Income Tax Act Cap 338 / Cap 340 consolidation, VAT Act Cap 349, Tax Procedures Code Act) with exact `legal_citation`.
  - `UNVERIFIED`: Placeholder, administrative guidance, or user-supplied parameter awaiting statutory verification.
  - `PROPOSED_UNENACTED`: Bill/amendment not yet confirmed enacted.
- `legal_citation`: Exact statutory section/schedule & Finance/Amendment Act reference.
- `parameters_json`: Exact decimal strings (e.g., `"0.18"`, `"235000.00"`), never floats.

### 1.2 Handling of Unverified & Legacy Hardcoded Rules
Rules inherited from legacy `f90ab88` code are explicitly audited during seeding:
1. **Verified Baseline Examples (to be confirmed with enacted gazetted texts in Phase 1 seeding):**
   - VAT Standard Rate (`18%` / `0.18`), WHT VAT (`6%` / `0.06`), CIT Standard Rate (`30%` / `0.30`), Pre-July 2026 Resident Monthly PAYE brackets (`0–235,000` 0%, `235,001–335,000` 10%, `335,001–410,000` 20%, `410,001–10,000,000` 30%, excess over `10,000,000` +10%).
2. **Rules Requiring Explicit Flagging / Verification:**
   - Legacy `payeEngine.ts` encoded `01/04/2026` secondary flat rate change (`30% -> 40%`) and `01/07/2026` PAYE bracket threshold shift (`235,000 -> 335,000`). Unless verified against enacted Uganda Gazette / URA statutory instruments during Phase 1 rule seeding, these future-dated transitions **must** carry `verification_status = 'UNVERIFIED'` or `'PROPOSED_UNENACTED'` until documented with exact Act citation.
   - Legacy `triWayEngine.ts` applied a flat `20%` (`0.20`) TPCA penalty estimate. Statutory penalties and interest under the Tax Procedures Code Act vary by offense (late filing, false/misleading statement penal tax, interest capped/monthly rate) and **must never be applied silently as a flat 20%**. Penalty/interest engines only compute when an explicit verified statutory penalty rule is selected, or mark output `UNVERIFIED_RULE_DEPENDENT`.

---

## 2. Decimal Arithmetic & Rounding Standard

- **Type Enforcement:** Every Python tax engine accepts and returns `decimal.Decimal` objects (`ROUND_HALF_UP` per UGX whole-shilling or 2-decimal precision rule configured on the `statutory_rules` row).
- **Prohibited Patterns:** `float`, `numpy.float64`, and JavaScript `number` arithmetic inside calculation code are forbidden and checked via static tests/linters.
- **Database Parity:** Inputs read from PostgreSQL `NUMERIC(18,2)` / `NUMERIC(20,6)` arrive via `psycopg` natively as Python `Decimal` instances without intermediate float conversion.

---

## 3. Domain Tax Engines

### 3.1 PAYE Engine (`tax_engines.paye`)
- Evaluates primary progressive brackets for `(gross_income, accounting_period)` via active `statutory_rules` effective on `period.end_date` (or explicit pay date).
- Evaluates secondary employment withholding under applicable secondary employment rule (`PRE` vs `POST` effective date).
- Supports explicit distinction between:
  - `reported_paye_exposure`: Using employer-reported `gross_total_income`.
  - `recomputed_paye_exposure`: Using `basic_salary + taxable_allowances_and_benefits` when allowances discrepancy exists.

### 3.2 VAT Engine (`tax_engines.vat`)
- Computes monthly & annual VAT output obligations on verified `STANDARD_18` supplies vs `ZERO_RATED`, `EXEMPT`, and `DEEMED`.
- Isolates `UNKNOWN_TAX_CATEGORY` lines into a **suspense variance** (`potential_vat_if_standard_rated_ugx`) tagged `ESTIMATED_REQUIRES_DOCS` rather than assuming exempt or taxable.
- Computes Section 28 disallowed input VAT exposure, non-EFRIS invoice input claims, and net VAT payable/credit carry-forward reconciliation (credit accumulation checks when zero-rated supplies are zero).

### 3.3 WHT Engine (`tax_engines.wht`)
- Validates WHT rates per payment category (`goods_services_over_threshold`, `professional_management_fees`, `rent`, `dividends`, `interest`, `non_resident_services`) against effective-dated `statutory_rules`.
- Reconciles:
  1. WHT credits claimed on VAT/ITR returns vs verified `wht_certificates` suffered.
  2. Qualifying expense schedules vs WHT declared and remitted as a withholding agent.

### 3.4 Corporate Income Tax (CIT) Engine (`tax_engines.cit`)
- Reconstructs statutory Tax Computation schedule:
  - `Accounting Profit / (Loss) before Tax` (from normalized Income Statement)
  - `+ Disallowed Expenses / Add-Backs` (e.g., unsupported purchases, non-deductible fines/penalties, excessive entertainment/provisions, depreciation add-back)
  - `- Allowable Deductions & Capital Allowances` (wear and tear / industrial building allowances per statutory class rates)
  - `+ Unexplained Revenue Suppression` / `+ Disallowed Cost of Sales` (linked from Tri-Way & Inventory engines, flagged strictly by evidence strength)
  - `- Verified Brought-Forward Assessed Losses`
  - `= Chargeable Income` -> multiplied by effective-dated CIT rate (with explicit loss/minimum-tax checks only if verified statutory rule applies).

---

## 4. Calculation Snapshots & Reproducibility Contract

```
[Normalized Inputs] + [AuditCase Period] + [StatutoryRuleSet (frozen on run)]
         │
         ▼
  CalculationRun (records input_manifest_sha256 + engine_version + include_unverified_rules)
         │
         ▼
  CalculationSnapshot (immutable input_payload_json + output_payload_json + exposure split)
```

1. **Input Hashing:** Before executing any calculation, canonical sorted input records are serialized with exact decimal strings and hashed (`SHA-256` -> `input_manifest_sha256`).
2. **Rule Set Freezing:** Binding a `statutory_rule_set` to a `calculation_run` sets `is_frozen = TRUE` so future rule updates create a new `version_tag` rather than mutating historical audit exposures.
3. **Confirmed vs. Unverified Exposure Split:** Every `calculation_snapshots` row records two completely separate totals:
   - `confirmed_exposure_ugx`: Computed strictly from `VERIFIED` statutory rules and `CONFIRMED` / `DERIVED_FROM_CONFIRMED` facts.
   - `unverified_scenario_exposure_ugx`: Any component relying on `UNVERIFIED` / `PROPOSED_UNENACTED` rules or `ESTIMATED_INSUFFICIENT_EVIDENCE` inputs. **These two totals are never silently summed into a headline liability.**
4. **Deterministic Replay Test:** Re-running the same `engine_version` against `input_payload_json` and `rule_set_id` must reproduce bit-for-bit identical `Decimal` outputs in Pytest regression suites.
