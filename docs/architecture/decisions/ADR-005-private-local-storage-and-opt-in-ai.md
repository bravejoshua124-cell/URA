# ADR-005: Private Content-Addressed Local Vault & Default-Off External AI

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
Taxpayer returns, payroll schedules, and commercial invoices contain highly sensitive personal and financial information. Sending taxpayer records automatically to third-party cloud APIs violates local-first confidentiality principles.

## Decision
1. Store uploaded source files and generated working papers in a private local vault directory (`URA_VAULT_ROOT`) indexed by SHA-256 hash.
2. Run deterministic local parsers (`openpyxl`, `csv`, `pdfplumber`, local Tesseract OCR) for all structured and semi-structured documents.
3. Default `AI_EXTRACTION_MODE` to `disabled`. External AI extraction requires explicit per-document investigator opt-in, and AI outputs are strictly confined to bounded extraction suggestions validated against source text—never tax calculation.

## Consequences
- Complete offline operability for core tax audit workflows.
- Unified backup/restore tooling must pair `pg_dump` with vault blob snapshots to keep DB pointers and disk artifacts synchronized.
