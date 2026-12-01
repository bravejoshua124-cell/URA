# Data Dictionary — URA Tax Audit Intelligence Platform

This directory defines the canonical data structures, PostgreSQL field types, Python `Decimal` / Pydantic contracts, enumeration vocabularies, and provenance rules across every domain of the platform.

## Dictionary Modules
1. [Canonical Financial Statements & YoY Models](./canonical-financial-statements.md)
2. [Tax Returns, Computations & WHT Declarations](./tax-returns-and-declarations.md)
3. [EFRIS Invoices, Line Items & Payroll Transactions](./efris-and-transactions.md)
4. [Products, Unit Conversions, Pricing & Inventory](./inventory-and-pricing.md)
5. [Provenance, Statutory Rules, Calculation Snapshots & Audit Issues](./audit-issues-and-provenance.md)

## Global Type Conventions

| Logical Type | PostgreSQL Type | Python Type | Notes |
|---|---|---|---|
| Monetary Amount (UGX / Base) | `NUMERIC(18,2)` | `decimal.Decimal` | Quantized to 2 decimal places (`ROUND_HALF_UP`) or whole UGX per rule |
| Quantity / Unit Price / Multiplier | `NUMERIC(20,6)` | `decimal.Decimal` | Preserves sub-unit precision across packaging conversions |
| Tax Rate / Ratio / % | `NUMERIC(9,6)` | `decimal.Decimal` | Stored as decimal fraction (e.g., `0.180000` for 18%) |
| Entity Identifier | `UUID` | `uuid.UUID` | Generated locally (`uuid4`) |
| SHA-256 Digest | `CHAR(64)` | `str` | Lowercase hex digest of immutable file bytes or input manifest |
| Period Identifier | `VARCHAR(20)` | `str` | `YYYY-MM`, `FY2023-2024`, or `UNKNOWN_SOURCE_PERIOD` |
| Fact Classification Enum | `VARCHAR(35)` | `FactClassification` | `CONFIRMED_OBSERVED`, `DERIVED_FROM_CONFIRMED`, `ESTIMATED_INSUFFICIENT_EVIDENCE`, `ANALYTICAL_PROJECTION` |
