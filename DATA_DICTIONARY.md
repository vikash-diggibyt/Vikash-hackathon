# Data dictionary

Schema source: `returns_desk/store.py`. Local SQLite uses the same logical tables as Unity Catalog.

Catalog and schema used by the deployed app:

- Catalog: `diggibyte_ai_day_hackathon`
- Schema: `default`
- Table prefix: `vk_returns_`

The original participant tables remain in `vikash_kumar.returns_desk`.

## Tables

| Table | Purpose | Mutability |
| --- | --- | --- |
| `orders` | Synthetic reference orders | Seeded reference data |
| `return_policies` | Store return rules | Seeded reference data |
| `return_requests` | Submitted cases | App writes |
| `audit_events` | Trace of user, AI, and system actions | App writes |

## `orders`

| Column | Type | Unit / notes |
| --- | --- | --- |
| `order_id` | TEXT | Primary key, format `ORD-####` |
| `store_id` | TEXT | Store id such as `S01`. Demo volume uses `S01` through `S520`. |
| `customer_id` | TEXT | Synthetic customer id |
| `customer_name` | TEXT | Synthetic name |
| `sku` | TEXT | Product SKU |
| `product_name` | TEXT | Display name |
| `amount` | REAL | Order amount |
| `purchase_date` | TEXT | `YYYY-MM-DD` |
| `receipt_present` | INTEGER / BOOLEAN | `1` present, `0` missing |
| `payment_method` | TEXT | `CARD` or `UPI` |

Seeded orders: `ORD-1001` through `ORD-1007` for the scripted demo, plus `ORD-2001` onward for volume. The deployed tables hold at least 500 orders.

## `return_policies`

| Column | Type | Unit / notes |
| --- | --- | --- |
| `policy_id` | TEXT | Primary key |
| `store_id` | TEXT | One policy per store |
| `return_window_days` | INTEGER | Days |
| `auto_review_amount_limit` | REAL | Amount threshold |
| `max_returns_30d` | INTEGER | Repeat-return threshold |
| `receipt_required` | INTEGER / BOOLEAN | Policy flag |
| `notes` | TEXT | Human-readable policy note |

| Store | Window | Amount limit | Max returns | Receipt required |
| --- | ---: | ---: | ---: | --- |
| `S01` | 30 days | 150.00 | 2 | Yes |
| `S02` | 14 days | 100.00 | 2 | Yes |
| `S03`–`S520` | 30 days, or 21 days when the store number is divisible by 5 | 150.00, or 120.00 for the 21-day stores | 2 | Yes |

The deployed policy table has one row per store so the demo catalog can show 500+ policies.

## `return_requests`

| Column | Type | Unit / notes |
| --- | --- | --- |
| `request_id` | TEXT | Primary key, format `RET-XXXXXXXX` |
| `created_at` | TEXT | UTC timestamp |
| `updated_at` | TEXT | UTC timestamp |
| `requester_role` | TEXT | Role key |
| `requester_name` | TEXT | Demo actor name |
| `store_id` | TEXT | Resolved store |
| `raw_text` | TEXT | Original request |
| `order_id` | TEXT | Extracted order id, nullable |
| `sku` | TEXT | Extracted SKU, nullable |
| `amount` | REAL | Extracted amount, nullable |
| `purchase_date` | TEXT | Extracted date, nullable |
| `reason` | TEXT | Extracted reason, nullable |
| `customer_id` | TEXT | From matched order, nullable |
| `extraction_notes` | TEXT | Missing-field notes |
| `classification` | TEXT | `STANDARD_RETURN`, `EXCEPTION_RETURN`, `UNSUPPORTED` |
| `priority` | TEXT | `P1`, `P2`, `P3` |
| `risk_score` | INTEGER | 0-100 |
| `risk_rationale` | TEXT | Plain-language explanation |
| `exception_flags` | TEXT | Comma-separated flags |
| `status` | TEXT | Workflow status |
| `ai_summary` | TEXT | Advisory summary |
| `ai_suggested_action` | TEXT | Allowed action key |
| `ai_source` | TEXT | Model name or fallback reason |
| `decision` | TEXT | `APPROVED` or `REJECTED`, nullable |
| `decision_note` | TEXT | Manager note, nullable |
| `decided_by` | TEXT | Manager name, nullable |
| `decided_at` | TEXT | Decision timestamp, nullable |

## `audit_events`

| Column | Type | Unit / notes |
| --- | --- | --- |
| `event_id` | TEXT | UUID |
| `request_id` | TEXT | Related case, or `NONE` for some denies |
| `created_at` | TEXT | UTC timestamp |
| `actor_role` | TEXT | User role or `system` |
| `actor_name` | TEXT | Actor or component name |
| `action` | TEXT | `SUBMIT`, `EXTRACT`, `CLASSIFY`, `AI_SUGGEST`, `STATUS`, `APPROVED`, `REJECTED`, `DENY` |
| `detail` | TEXT | Short evidence text |

## Relationships

- `return_requests.order_id` looks up `orders.order_id`
- `return_requests.store_id` looks up `return_policies.store_id`
- `return_requests.customer_id` is used to count prior returns
- `audit_events.request_id` belongs to `return_requests.request_id`

## Exception flags

| Flag | Meaning |
| --- | --- |
| `UNSUPPORTED_REQUEST` | Not a return or refund |
| `MISSING_FIELDS` | Required extracted fields are missing |
| `ORDER_NOT_FOUND` | Order id is not in reference data |
| `OUTSIDE_WINDOW` | Purchase is older than the store window |
| `AMOUNT_ABOVE_LIMIT` | Amount exceeds the auto-review limit |
| `SKU_MISMATCH` | Requested SKU differs from the order |
| `AMOUNT_MISMATCH` | Requested amount differs from the order |
| `MISSING_RECEIPT` | Receipt is required and not confirmed |
| `REPEAT_RETURNER` | Customer already reached the return-count limit |

## Data quality rules

- Use synthetic data only
- Keep the original request text
- Record missing fields instead of inventing values
- Stop incomplete requests at `NEEDS_INFO`
- Stop unsupported requests at `UNSUPPORTED`
- Score as of `AS_OF_DATE`, default `2026-12-19`
- Parameterize Databricks SQL
- Do not modify reference tables from the UI

## Sample inputs

See `data/sample_requests.txt` and `SAMPLE_REQUESTS` in `returns_desk/config.py`.
