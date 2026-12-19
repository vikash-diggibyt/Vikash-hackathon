# Project architecture

This document describes the application that exists in this repository. A shorter overview remains in [ARCHITECTURE.md](ARCHITECTURE.md).

## Runtime

| Layer | Technology |
| --- | --- |
| UI | Streamlit (`app.py`) |
| Service | Python `returns_desk` package |
| Local data | SQLite at `data/returns_desk.db` |
| Deployed data | Unity Catalog tables in `diggibyte_ai_day_hackathon.default` with prefix `vk_returns_` |
| Query path | Databricks SQL Warehouse via Statement Execution API |
| AI | Databricks chat completions, with deterministic fallback |
| Hosting | Databricks App `vikash-hackathon` |

Local default backend is SQLite (`STORE_BACKEND=sqlite`). The deployed app sets `STORE_BACKEND=databricks` in `app.yaml`.

## Request flow

```text
Role picker
  -> Submit / queue / dashboard page
    -> WorkflowService
      -> RBAC
      -> field extraction
      -> order and policy lookup
      -> exception flags and risk score
      -> advisory LLM suggestion
      -> persist case
      -> audit events
    -> manager approval or rejection
    -> dashboard aggregations
```

## Source layout

| Path | Responsibility |
| --- | --- |
| `app.py` | Role picker, submit form, case queue, approval, dashboard |
| `returns_desk/config.py` | Roles, sample requests, catalog names, as-of date |
| `returns_desk/workflow.py` | Submit, list, get, decide, dashboard |
| `returns_desk/extract.py` | Intent detection and field extraction |
| `returns_desk/scoring.py` | Classification, priority, risk score, rationale |
| `returns_desk/rbac.py` | Permissions and case visibility |
| `returns_desk/llm.py` | Advisory summary and next step |
| `returns_desk/store.py` | SQLite and Databricks persistence |
| `tests/test_workflow.py` | Workflow, extraction, RBAC, dashboard tests |
| `scripts/run_local_evidence.py` | Writes `evidence/workflow_evidence.json` |
| `scripts/grant_app_access.sql` | App service-principal grants |
| `data/sample_requests.txt` | Demo request texts |
| `app.yaml` | Databricks App command and environment |

## UI pages

The Streamlit sidebar exposes three pages:

1. Submit request
2. Case queue, including case detail, approval, and audit
3. Operations dashboard

There is no separate REST API. The UI calls `WorkflowService` in process.

## Workflow states

| Status | Meaning |
| --- | --- |
| `UNSUPPORTED` | Request is not a return or refund |
| `NEEDS_INFO` | Required fields or matching order/policy are missing |
| `PENDING_APPROVAL` | Valid return waiting for a store manager |
| `COMPLETED` | Manager approved the refund path |
| `REJECTED` | Manager rejected the return |

Unsupported and incomplete requests never enter the approval path. Even a standard in-policy return waits for manager confirmation.

## Roles

| Role | Submit | Approve | Visibility |
| --- | --- | --- | --- |
| `customer_service` | Yes | No | Own cases |
| `store_associate` | Yes | No | Own cases |
| `store_manager` | No | Yes, store `S01` | Store `S01` cases and dashboard |
| `ops_manager` | No | No | All cases and dashboard |

Role selection is a demo login. It is not enterprise SSO.

## AI integration

`returns_desk/llm.py` sends retrieved case context to the model named by `DATABRICKS_MODEL`. Deployed value: `system.ai.claude-haiku-5-5`. The deployed app calls Unity Gateway with the signed-in user's forwarded token after `ai-gateway` consent. If that call fails, it tries warehouse `ai_query`.

The model may return a summary and one allowed action:

- `CONFIRM_STANDARD_RETURN`
- `ROUTE_TO_MANAGER`
- `REQUEST_MORE_INFO`
- `DECLINE_UNSUPPORTED`

Guardrails then force the action to match the deterministic status. If the model is unavailable or returns invalid JSON, the app uses a deterministic fallback and records `ai_source`.

The model cannot approve, reject, or invent order facts.

## Data science signal

Risk is a transparent 0-100 score. Inputs:

- Days since purchase versus the store return window
- Amount versus the store auto-review limit
- SKU or amount mismatch against the order
- Missing receipt
- Repeat returns for the same synthetic customer

The case view shows the rationale in plain language.

## Deployment

- Workspace: `https://diggibyte.databricks.com/?o=7474644116043573`
- CLI profile used by existing docs: `diggibyte-hackathon`
- App URL: `https://vikash-hackathon-7474644116043573.aws.databricksapps.com`
- Warehouse resource alias in `app.yaml`: `sql-warehouse`

The live app is `https://vikash-hackathon-7474644116043573.aws.databricksapps.com`.

## What this repository does not contain

This project has no React frontend, Express API, Genie panel, Lakebase factory schema, SCADA pages, or temperature forecasting pipeline. Those belong to a different industrial IoT application outside this workspace.
