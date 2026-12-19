# Architecture

Full detail is in [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md).

## Flow

```text
User role
  -> Streamlit app
    -> Workflow service
      -> validation / RBAC
      -> text extraction
      -> Unity Catalog reference lookup
      -> exception flags + risk score
      -> Databricks LLM suggestion via Unity Gateway (warehouse ai_query, then deterministic fallback)
      -> human approval gate
      -> audit events
    -> operations dashboard
```

## Components

| Layer | Responsibility |
| --- | --- |
| `app.py` | Role picker, request form, case queue, approval, dashboard |
| `returns_desk/workflow.py` | Submit, decide, list, dashboard, audit |
| `returns_desk/extract.py` | Intent detection and field extraction |
| `returns_desk/scoring.py` | Classification, priority, risk score, rationale |
| `returns_desk/rbac.py` | Role permissions and case visibility |
| `returns_desk/llm.py` | Advisory summary and next step via Unity Gateway |
| `returns_desk/store.py` | SQLite for local tests, Statement Execution API for the deployed app |

## Control rules

- Unsupported requests never enter the approval path.
- Incomplete requests stop at `NEEDS_INFO`.
- Valid returns always stop at `PENDING_APPROVAL`.
- Only `store_manager` can approve or reject, and only for store `S01`.
- Every submit, extract, classify, AI suggestion, deny, and decision writes an audit event.

## Data science signal

Risk is a transparent 0-100 score using:

- days since purchase versus the store return window
- amount versus the store auto-review limit
- SKU or amount mismatch against the order
- missing receipt
- repeat returns for the same synthetic customer

The case view shows the rationale in plain language.

## Deployment

Python Streamlit on Databricks Apps. The existing app `vikash-hackathon` has the personal SQL warehouse attached as `sql-warehouse`. `app.yaml` reads `DATABRICKS_WAREHOUSE_ID` from that resource. Deployed tables are `diggibyte_ai_day_hackathon.default.vk_returns_*`.
