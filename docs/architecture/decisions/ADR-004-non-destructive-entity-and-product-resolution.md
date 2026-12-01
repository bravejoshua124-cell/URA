# ADR-004: Non-Destructive Counterparty & Product Identity Resolution

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
In EFRIS and financial data, suppliers, customers, and inventory items frequently appear with inconsistent descriptions (`Lugazi Sugar 1 Kg in 20 Kg Bag` vs `LUGAZI PACKED SUGAR 20*1KG`). Auto-merging solely on fuzzy text similarity previously risked corrupting gross margins and counterparty totals.

## Decision
1. Separate algorithmic matching from canonical entity linkage: similarity scorers write only `PROPOSED` entries to `counterparty_match_candidates` and `product_match_candidates`.
2. Auto-linking is permitted **only** on exact verified URA TIN match (with name-contradiction alerts) or exact SKU/standardized spec code match.
3. All other merges require explicit investigator confirmation (`CONFIRMED` -> `product_aliases` / `counterparty_aliases`), paired with explicit `product_unit_conversions` multipliers for differing pack sizes.

## Consequences
- Zero silent cross-contamination of distinct goods or unrelated taxpayers.
- Requires an ergonomic investigator review queue in the UI (addressed in UI design via side-by-side keyboard-driven candidate review).
