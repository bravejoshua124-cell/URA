# Inventory & Price Intelligence Architecture

**Scope:** Product-level purchase vs. selling price comparison, unit-of-measure normalization, commercial margin intelligence, and evidence-gated stock movement & closing inventory reconstruction.

---

## 1. Core Architectural Safeguards

Legacy `itemPriceDatabase.ts` and `fuzzyItemMatcher.ts` mixed auto-merged fuzzy items, unconfirmed packaging equivalences, and hardcoded industry benchmarks directly inside browser state. The target architecture enforces three non-negotiable boundaries:

1. **No Auto-Merging by Name Similarity:** Fuzzy algorithms only generate `product_match_candidates` (`PROPOSED`). Purchase and sales lines roll up into a `canonical_product` **only** via exact SKU/code or explicit investigator confirmation in `product_aliases`.
2. **Unit-of-Measure (UoM) Dimensional Integrity:** Comparing unit prices or summing quantities across `1kg` retail packs and `20kg` sacks (`Lugazi Sugar 1 Kg in 20 Kg Bag` vs `LUGAZI PACKED SUGAR 20*1KG`) requires explicit conversion rules in `product_unit_conversions`. Unconverted mismatched UoMs **cannot** be combined into a margin or stock balance.
3. **Facts vs. Estimates Separation:** Missing opening inventory, missing physical count evidence, or unmatched line items downgrade stock reconstructions to `ESTIMATED_INSUFFICIENT_EVIDENCE` or block quantitative reconstruction cleanly instead of fabricating closing stock.

---

## 2. Product Normalization & UoM Conversion Pipeline

### 2.1 Multi-Factor Packaging & Specification Parser
Every `efris_invoice_lines` description passes through a deterministic spec extractor producing structured metadata (without altering `raw_item_name`):
- **Primary Measure & Unit:** Weight (`kg`, `g`), Volume (`l`, `ml`), Length (`m`, `mm`), Gauge (`28g`, `30g`).
- **Pack Multiplier Detection:** Recognizes compound packaging patterns (`20*1kg`, `20x1kg`, `1kg in 20kg bag`, `12 x 500ml`, `box of 24`) to distinguish:
  - `pack_count` = `20`
  - `unit_size` = `1kg`
  - `total_net_weight` = `20kg`
- **Matching Rule:** Candidate scoring compares base commodity tokens, brand tokens, and **total net measure** alongside **pack structure**, preventing false rejections (e.g., `20kg bag` vs `20*1kg`) while strictly flagging incompatible sizes (e.g., `50kg` vs `25kg` -> `spec_conflict = TRUE`).

### 2.2 Explicit Unit Conversion Ledger (`product_unit_conversions`)
For each `canonical_product`, the investigator sets a single `base_uom` (e.g., `kg` or `bag_20kg`). Every alias maps via an explicit `multiplier`:
- Example: `LUGAZI PACKED SUGAR 20*1KG` (if invoiced per `20kg` bale, `multiplier = 20.000000` into `base_uom = kg`; if invoiced per `1kg` packet, `multiplier = 1.000000`).
- Normalized Quantity: `norm_qty = raw_qty * multiplier`
- Normalized Unit Price: `norm_unit_price = net_amount / norm_qty` (computed in `NUMERIC(20,6)`).

---

## 3. Purchase vs. Selling Price & Margin Intelligence

For each confirmed `canonical_product` within an `accounting_period` (or full audit window):

| Metric | Formula (`Decimal`) | Audit Signal |
|---|---|---|
| **Weighted Avg Purchase Cost** | `SUM(purchase_net_amount) / SUM(purchase_norm_qty)` | Baseline unit procurement cost |
| **Weighted Avg Selling Price** | `SUM(sales_net_amount) / SUM(sales_norm_qty)` | Realized unit selling price |
| **Unit Margin & Margin %** | `(avg_sell - avg_purchase) / avg_sell * 100` | Identifies below-cost trading (`avg_sell < avg_purchase`) |
| **Implied Below-Cost Revenue Variance** | `(avg_purchase - avg_sell) * sold_norm_qty` (when `avg_sell < avg_purchase`) | Quantifies potential under-invoicing / unrecorded cash top-ups (tagged `ANALYTICAL_INDICATOR`, not automatic tax liability) |
| **Benchmark Price Variance** | `avg_sell - benchmark_avg_sell_price` | Compares against `product_price_benchmarks` (`TAXPAYER_PRIOR_PERIOD` vs `MARKET_REFERENCE_VERIFIED` vs `MARKET_REFERENCE_UNVERIFIED`) |

### 3.1 Anomaly Detection Triggers
- **Below-Cost Selling Alert:** Selling unit price consistently below weighted purchase cost across confirmed matched items without clearance/spoilage documentation.
- **Extreme Price Dispersion:** Same item sold to specific buyers at steep unexplained discounts (`>25%` below taxpayer's own median selling price -> potential related-party transfer pricing or partial off-invoice payment).
- **Phantom Cost Spike:** Purchase unit price sharply exceeding historical/market range from a single counterparty TIN.

---

## 4. Stock Movement & Closing Inventory Reconstruction

### 4.1 Conservation Equation (Quantity Basis)
For a `canonical_product` over `[period_start, period_end]`:

$$\text{Implied Closing Qty} = \text{Opening Stock Qty} + \text{Verified Purchased Qty} - \text{Verified Sold Qty} \pm \text{Documented Adjustments}$$

And on an aggregate financial Cost-of-Sales basis (when unit quantities are incomplete):

$$\text{Implied Closing Inventory (UGX)} = \text{Opening Inventory (FS)} + \text{Net Verified Purchases} - \frac{\text{Verified Revenue}}{1 + \text{Observed Markup Ratio}}$$

### 4.2 Strict Evidence Sufficiency Gate
Before emitting a `stock_reconstructions` result, the engine evaluates 4 mandatory sufficiency gates:

| Gate Check | Failure Outcome (`sufficiency_status`) | Behavior |
|---|---|---|
| 1. Confirmed product mapping & consistent `base_uom` across all included purchase/sale lines | `PARTIAL_UOM_GAPS` or `INSUFFICIENT_UNMATCHED_ITEMS` | Quantitative qty reconstruction **blocked** (or restricted strictly to confirmed matched subset with coverage `%` reported). |
| 2. Verified `OPENING_STOCK` observation present for `period_start` | `INSUFFICIENT_NO_OPENING_STOCK` | Cannot compute closing stock reliably; engine outputs **Net Period Stock Build/Drawdown** (`Purchased Qty - Sold Qty`) only, labeled `PARTIAL_FLOW_ONLY`. |
| 3. `quantity_is_derived = FALSE` on >= 95% of value | `ESTIMATED_INSUFFICIENT_EVIDENCE` | Marks `fact_classification = 'ESTIMATED_INSUFFICIENT_EVIDENCE'` with explicit warning banner. |
| 4. Credit notes / returns properly netted against gross sales/purchases | `CREDIT_NOTE_UNADJUSTED` warning | Flags potential double-counted volume until credit notes reconciled. |

### 4.3 Audit Interpretations of Stock Variances
- **Negative Implied Closing Stock (`Opening + Purchases < Sold`):** Physical impossibility if all purchases are recorded — strong indicator of **unrecorded/off-book purchases** or UoM mismatch requiring investigator review.
- **Implied Closing Stock >> Balance Sheet Closing Inventory:** Indicates potential **unrecorded/omitted sales** (stock physically disappeared without EFRIS sales invoice) or **overstated stock write-offs/shrinkage**.
- **Implied Closing Stock << Balance Sheet Closing Inventory:** Indicates potential **fictitious closing stock padding** (suppressing Cost of Sales or masking obsolete stock) or **unrecorded purchases**.
