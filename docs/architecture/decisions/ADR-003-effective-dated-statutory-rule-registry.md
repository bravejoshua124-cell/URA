# ADR-003: Effective-Dated Statutory Rule Registry & Reproducible Snapshots

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
Legacy `payeEngine.ts` and `triWayEngine.ts` hardcoded statutory transition dates (`01/04/2026`, `01/07/2026`) and penalty assumptions (`20%`) directly inside code without legal citations, verification flags, or snapshot history.

## Decision
1. Externalize all rates, brackets, thresholds, and statutory parameters into versioned `statutory_rule_sets` and effective-dated `statutory_rules` tables.
2. Require `verification_status` (`VERIFIED`, `UNVERIFIED`, `PROPOSED_UNENACTED`) and `legal_citation` on every rule.
3. Freeze a `statutory_rule_set` as soon as any `calculation_run` references it, storing full serialized inputs/outputs and `input_manifest_sha256` in `calculation_snapshots`.
4. Always split `confirmed_exposure_ugx` (verified rules + confirmed inputs) from `unverified_scenario_exposure_ugx`.

## Consequences
- Historical working papers remain 100% reproducible even when tax laws change in subsequent Finance Acts.
- Eliminates accidental presentation of unverified or proposed rates as confirmed URA tax assessments.
