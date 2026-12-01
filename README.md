# URA Tax Audit Intelligence Platform

Single-user, local-first tax audit and investigation workstation for Uganda tax audit workflows.

## Product Principles

- **Single-User Local Workstation:** Binds strictly to `127.0.0.1` (`localhost`). No login, registration, user tables, RBAC, or multi-user approval chains.
- **Private Local Storage:** Source files are stored in a content-addressed SHA-256 vault (`URA_VAULT_ROOT`) and never exposed over public or static HTTP paths.
- **Zero Default External AI:** `AI_EXTRACTION_MODE=disabled` by default; financial and tax calculations run strictly deterministically using `decimal.Decimal` and PostgreSQL `NUMERIC(18,2)` / `NUMERIC(20,6)` / `NUMERIC(9,6)`.
- **Non-Destructive Provenance:** Raw source values are preserved alongside `document_locations` and append-only `manual_overrides`. Unknown dates/periods stay explicitly `NULL`.
- **Verified Statutory Discipline:** Rule sets are effective-dated, marked `VERIFIED` / `UNVERIFIED` / `PROPOSED_UNENACTED`, and frozen on execution with deterministic SHA-256 calculation input manifests.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Python 3.11+, FastAPI modular monolith (`vault`, `cases`, `ingestion`, `rules_registry`, `snapshots`)
- **Database:** PostgreSQL 15+ with SQLAlchemy 2.x and Alembic migrations
- **Testing:** Pytest (`backend/tests`) and Playwright (`e2e/`)

## Architecture & Operations Documentation

- Architecture & Data Dictionary: [`docs/architecture/`](./docs/architecture/) and [`docs/data-dictionary/`](./docs/data-dictionary/)
- Architecture Decision Records: [`docs/architecture/decisions/`](./docs/architecture/decisions/)
- Local Development & Backup Guide: [`docs/operations/local-development.md`](./docs/operations/local-development.md)

## Quick Start

See [`docs/operations/local-development.md`](./docs/operations/local-development.md) for full Windows/Linux setup, PostgreSQL initialization, Alembic migrations, running both servers, and running Pytest/Playwright.
