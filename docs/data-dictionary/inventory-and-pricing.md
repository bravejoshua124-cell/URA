# Products, Unit Conversions, Pricing & Inventory

Covers non-destructive product normalization, pack/UoM multipliers, price benchmarks, and evidence-gated stock reconstructions.

---

## 1. `canonical_products` & `product_aliases`

### `canonical_products`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Canonical product SKU identity |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `canonical_sku_code` | `VARCHAR(80)` | Yes | | Official SKU/bar code if available |
| `canonical_name` | `TEXT` | No | | Standardized commodity name (e.g., `"Lugazi Refined Sugar 1kg Pack"`) |
| `goods_category` | `TEXT` | Yes | | Sector/category classification |
| `base_uom` | `VARCHAR(24)` | No | | Common quantity unit (`kg`, `litre`, `piece`, `bag_50kg`) |
| `spec_signature` | `TEXT` | Yes | | Canonical numeric spec key (e.g., `"20x1kg=20kg"`) |
| `is_confirmed` | `BOOLEAN` | No | Default `FALSE` | `TRUE` once confirmed by investigator or exact code |

### `product_aliases`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Alias mapping row |
| `canonical_product_id` | `UUID` | No | FK -> `canonical_products(id)` | Target canonical product |
| `raw_description` | `TEXT` | No | | Exact raw item description from EFRIS/stock file |
| `side` | `VARCHAR(15)` | No | `PURCHASE`, `SALE`, `STOCK` | Document context |
| `source_uom` | `VARCHAR(24)` | Yes | | Unit inferred or declared on source invoices |
| `link_basis` | `VARCHAR(25)` | No | `EXACT_CODE`, `EXACT_NORMALIZED`, `MANUAL_CONFIRMED`, `REVOKED` | Never auto-confirmed via name similarity alone |
| `confirmed_at` | `TIMESTAMPTZ` | Yes | | Confirmation timestamp |
| `rationale` | `TEXT` | Yes | | Optional investigator justification |

---

## 2. `product_unit_conversions` & `product_match_candidates`

### `product_unit_conversions`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Conversion rule ID |
| `canonical_product_id` | `UUID` | No | FK -> `canonical_products(id)` | Target canonical product |
| `from_uom` | `VARCHAR(24)` | No | | Source invoice UoM (e.g., `bale_20x1kg`) |
| `to_base_uom` | `VARCHAR(24)` | No | | Product `base_uom` (e.g., `kg`) |
| `multiplier` | `NUMERIC(20,6)` | No | `CHECK (multiplier > 0)` | Exact factor (`20.000000`) |
| `evidence_basis` | `VARCHAR(30)` | No | `PACKAGING_SPEC_EXACT`, `DOCUMENTED_INVOICE_NOTE`, `INVESTIGATOR_CONFIRMED` | Provenance of conversion factor |
| `source_document_id` | `UUID` | Yes | FK -> `source_documents(id)` | Supporting document if applicable |

### `product_match_candidates`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Candidate pair ID |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `purchase_raw_description` | `TEXT` | No | | Supplier line description |
| `sale_raw_description` | `TEXT` | No | | Taxpayer sales line description |
| `similarity_score` | `NUMERIC(5,2)` | No | `0.00` to `100.00` | Heuristic match score |
| `spec_conflict` | `BOOLEAN` | No | Default `FALSE` | `TRUE` when weights/sizes conflict (e.g., `50kg` vs `25kg`) |
| `matched_tokens_json` | `JSONB` | No | | Shared normalized tokens & spec comparison details |
| `decision_status` | `VARCHAR(20)` | No | `PROPOSED`, `CONFIRMED`, `REJECTED` | Never auto-promoted without confirmation |

---

## 3. `inventory_observations` & `stock_reconstructions`

### `inventory_observations`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Observation ID |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `accounting_period_id` | `UUID` | No | FK -> `accounting_periods(id)` | Period of count / balance sheet date |
| `canonical_product_id` | `UUID` | Yes | FK -> `canonical_products(id)` | Specific product (`NULL` if aggregate FS inventory balance) |
| `source_document_id` | `UUID` | No | FK -> `source_documents(id)` | Source FS / stock sheet |
| `document_location_id` | `UUID` | No | FK -> `document_locations(id)` | Exact page/cell anchor |
| `observation_type` | `VARCHAR(30)` | No | `OPENING_STOCK`, `CLOSING_STOCK_PER_FS`, `PHYSICAL_COUNT`, `STOCK_ADJUSTMENT` | Role in conservation formula |
| `quantity` | `NUMERIC(20,6)` | Yes | | Physical units (`NULL` for value-only FS notes) |
| `uom` | `VARCHAR(24)` | Yes | | Unit of observation |
| `total_cost_value` | `NUMERIC(18,2)` | Yes | | Carrying cost in UGX |
| `unit_cost` | `NUMERIC(20,6)` | Yes | | Cost per unit |

### `stock_reconstructions`
| Field | PostgreSQL Type | Nullable | Constraints / Values | Description |
|---|---|---|---|---|
| `id` | `UUID` | No | PK | Reconstruction record ID |
| `audit_case_id` | `UUID` | No | FK -> `audit_cases(id)` | Owning case |
| `calculation_run_id` | `UUID` | No | FK -> `calculation_runs(id)` | Reproducible snapshot link |
| `canonical_product_id` | `UUID` | Yes | FK -> `canonical_products(id)` | Product (`NULL` for aggregate COGS inventory bridge) |
| `period_start` | `DATE` | No | | Window start |
| `period_end` | `DATE` | No | | Window end |
| `sufficiency_status` | `VARCHAR(35)` | No | `SUFFICIENT_EVIDENCE`, `PARTIAL_UOM_GAPS`, `INSUFFICIENT_NO_OPENING_STOCK`, `INSUFFICIENT_UNMATCHED_ITEMS` | Evidence gate outcome |
| `opening_qty` | `NUMERIC(20,6)` | Yes | | Confirmed opening quantity |
| `purchased_qty` | `NUMERIC(20,6)` | Yes | | Net verified purchase quantity |
| `sold_qty` | `NUMERIC(20,6)` | Yes | | Net verified sales quantity |
| `implied_closing_qty` | `NUMERIC(20,6)` | Yes | | `opening + purchased - sold` (if sufficient evidence) |
| `declared_closing_qty` | `NUMERIC(20,6)` | Yes | | Observed physical/FS closing quantity |
| `qty_variance` | `NUMERIC(20,6)` | Yes | | `declared_closing_qty - implied_closing_qty` |
| `implied_cogs_ugx` | `NUMERIC(18,2)` | Yes | | Derived Cost of Sales where applicable |
| `fact_classification` | `VARCHAR(35)` | No | `DERIVED_FROM_CONFIRMED`, `ESTIMATED_INSUFFICIENT_EVIDENCE` | Explicit fact-vs-estimate status |
