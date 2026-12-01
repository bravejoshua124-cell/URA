# ADR-006: Workstation UI Principles (Impeccable Operate Mode & UI/UX Pro Max)

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
The platform is a single-user, high-density tax investigation tool used for prolonged analysis across thousands of EFRIS rows, multi-year financial statements, and statutory computations.

## Decision
Adopt **Impeccable (`Operate` mode)** and **UI/UX Pro Max (Swiss Minimalist, Density 8/10)** design standards across all Phase 1+ frontend work:
1. High-contrast restrained palette (`#F8FAFC` canvas, `#FFFFFF` workspace cards, `#0F172A` primary ink, `#1D4ED8` active action blue, semantic emerald/amber/crimson restricted to status & exposure signals).
2. Strict `tabular-nums` alignment (`JetBrains Mono` / monospaced figures) on every financial, TIN, percentage, and variance cell.
3. Explicit inline visual distinction between `OBSERVED` facts, `ESTIMATED` reconstructions, `UNVERIFIED RULE` scenarios, and `USER OVERRIDE` values.
4. Progressive disclosure, sticky headers, split-pane source document location inspection, SVG-only Lucide iconography (zero UI emojis), full keyboard accessibility, and Playwright E2E regression tests.

## Consequences
- Eliminates decorative UI bloat and improves high-density audit scanning speed.
- Prevents visual confusion between confirmed tax assessments and analytical estimates.
