# ADR-001: Modular Monolith & Single-User Localhost Architecture

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
The prior URA application ran entirely in the browser with no persistent database, no document vault, and in-memory JavaScript processing. The redesigned platform must execute heavy spreadsheet/PDF extraction, cross-year financial analysis, deterministic tax computation, and working-paper generation on the investigator's own computer.

## Decision
1. Implement the backend as a **Python 3.12+ / FastAPI Modular Monolith** organized into strictly bounded domain packages (`cases`, `ingestion`, `financials`, `returns`, `efris`, `resolution`, `reconciliation`, `inventory`, `rules_registry`, `tax_engines`, `audit_issues`).
2. Bind all services strictly to `127.0.0.1` (`localhost`) backed by a local PostgreSQL 16+ database and local filesystem vault.
3. Explicitly omit authentication, login, user accounts, RBAC, officer assignments, and multi-user approval workflows because this is a single-user local workstation.

## Consequences
- Zero network latency or distributed transaction complexity between ingestion, reconciliation, and tax engines.
- Pure-Python calculation modules can be exhaustively unit-tested with Pytest without spinning up containers or message brokers.
- Should multi-machine sync ever be desired in a future phase, case export/backup bundles provide clean portability without compromising single-user simplicity.
