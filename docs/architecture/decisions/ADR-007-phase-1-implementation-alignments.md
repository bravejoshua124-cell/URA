# ADR-007: Phase 1 Implementation Alignments & Gap Resolutions

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
Comparing the Phase 0 architecture documentation against the actual repository (`package.json`, `playwright.config.ts`, `.env.example`) and the host environment surfaced four minor technical details requiring explicit documentation prior to Phase 1 coding.

## Decisions
1. **Frontend Dev Server Port & API Proxy:** Phase 0 `security-and-storage.md` cited Vite port `5173`. The actual repository (`package.json`, `playwright.config.ts`) runs Vite on port `3000` (`127.0.0.1:3000`). Phase 1 configures Vite `/api` proxying to `VITE_API_PROXY_TARGET` (default `http://127.0.0.1:8000`) and FastAPI CORS origins for both port `3000` and `5173`. FastAPI `BACKEND_PORT` is configurable via environment variable (default `8000`, e.g., `8001` when `8000` is already bound on a host).
2. **PostgreSQL Engine Compatibility:** `database-design.md` targets PostgreSQL 16+, while Debian 12 packages PostgreSQL 15. All Phase 1 types (`UUID`, `NUMERIC(18,2)`, `NUMERIC(20,6)`, `NUMERIC(9,6)`, `JSONB`, `TIMESTAMPTZ`, partial unique indexes, and `pg_trgm`) are supported identically on PostgreSQL 15 and 16+.
3. **Single-Active Override Constraint:** `docs/data-dictionary/audit-issues-and-provenance.md` specifies `"Only one active override per extracted_field_id"` on `manual_overrides`. Phase 1 implements this explicitly in PostgreSQL via partial unique index `uq_manual_overrides_one_active ON manual_overrides (extracted_field_id) WHERE is_active = TRUE`.
4. **Statutory Rule Registry Phase 1 Fixtures:** Per Phase 1 scope, no unverified Ugandan tax rates are asserted as verified statute. Phase 1 seeds only clearly labeled illustrative/fixture rule-set examples (`verification_status = 'UNVERIFIED'`) or empty starter rule sets ready for verified statutory curation in Phase 5, plus full API/service support for `VERIFIED`, `UNVERIFIED`, and `PROPOSED_UNENACTED` entries with explicit `legal_citation`.
5. **Phase 1 Migration Scope:** Initial Alembic migration `0001_phase1_foundation` provisions strictly the 13 Phase 1 tables defined in `implementation-roadmap.md` (`taxpayers`, `audit_cases`, `accounting_periods`, `source_documents`, `document_locations`, `ingestion_jobs`, `extracted_fields`, `validation_issues`, `manual_overrides`, `statutory_rule_sets`, `statutory_rules`, `calculation_runs`, `calculation_snapshots`). Phase 2–6 tables will ship in subsequent phase migrations.
