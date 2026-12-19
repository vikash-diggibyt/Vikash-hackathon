# ReturnFlow — Retail Returns Exception Desk

Full-stack **React + FastAPI** hackathon application for a retail return and refund workflow. A requester pastes email/invoice text, uploads a document (`.txt`, `.eml`, `.md`, `.csv`, `.json`), or uses the guided form. The app extracts facts live, matches synthetic ERP order and policy records, flags exceptions, computes an explainable 0–100 risk score, requests an advisory next step from a Databricks Foundation Model, and enforces a store-manager approval gate with an immutable audit trail.

## What this solves

Return requests previously arrived through email and spreadsheets with fragmented ownership. ReturnFlow unifies intake, verification, risk explainability, AI recommendations, human approval gates, audit history, and operational BI into a single role-aware application.

## Architecture (v2 — React + FastAPI)

| Layer | Technology |
| --- | --- |
| Frontend | **React 18 + Vite + Tailwind CSS + Recharts + Lucide** (`frontend/`) |
| Backend / API | **FastAPI + Uvicorn** (`server.py`) serving both `/api/*` and built `frontend/dist` |
| Domain Service | `returns_desk/` (`extract.py`, `scoring.py`, `rbac.py`, `llm.py`, `workflow.py`, `store.py`) |
| Local Store | SQLite (`data/returns_desk.db`) |
| Deployed Store | Unity Catalog tables (`diggibyte_ai_day_hackathon.default.vk_returns_*`) |
| AI Advisory | `system.ai.claude-haiku-5-5` via Databricks Unity Gateway (with `ai_query` & deterministic fallback) |
| Legacy UI | Streamlit prototype retained at `app.py` |

## Key Views

1. **Operations Control Tower (`DashboardPage`)**: KPIs (Volume, Pending Approval, Exception Rate, Avg Turnaround, Active Bottleneck), Avg Risk, Est. Time Saved, and interactive Recharts (Status, Classification, Top Exception Drivers, Priority Load, Volume by Store, Priority Attention Queue).
2. **Return Intake Workbench (`SubmitPage`)**: Free text, drag-and-drop file upload, guided order builder, quick scenarios, and **real-time debounced Live Pre-Check** showing extracted field checks, projected risk gauge, flags, and ERP match before submission.
3. **Case Queue (`QueuePage`)**: Searchable, filterable, sortable table with status pills, priority badges, risk bars, and store scope.
4. **Case Detail & Human Gate (`CaseDetailPage`)**: 6-stage visual workflow stepper, side-by-side **Extracted vs. ERP & Policy** verification matrix, AI advisory card (clearly marked read-only), explainable risk factor breakdown, manager approval/rejection gate with required note, visual audit timeline, and CSV audit export.
5. **ERP & Policies (`ReferencePage`)**: Read-only order and store policy catalog with one-click **Start Return** prefill.
6. **Audit Trail (`AuditPage`)**: Role-scoped compliance event log with action filters and search.

## Bugs Fixed in This Upgrade

- **Active Bottleneck (`workflow.py`)**: Now evaluates only open/blocking statuses (`PENDING_APPROVAL`, `NEEDS_INFO`) and returns `CLEAR` when queues are empty — never `COMPLETED`.
- **30-Day Repeat-Returner Window (`store.py`)**: Filters prior returns by a rolling 30-day window relative to `AS_OF_DATE` and excludes `REJECTED` cases.
- **Unknown Intent Guardrail (`scoring.py`)**: Off-topic text without an order ID or SKU now stops safely at `UNSUPPORTED` rather than `NEEDS_INFO`.
- **Redundant Query Removed (`workflow.py`)**: `store_manager` dashboard no longer runs a discarded `ops_manager` query.
- **Amount Extraction Scrubbing (`extract.py`)**: Scrubs order IDs, SKUs, and dates before fallback numeric matching.
- **Forwarded User Token (`llm.py`, `server.py`)**: Passes Databricks Apps `x-forwarded-access-token` explicitly from FastAPI to Unity Gateway.

## Assumptions

- Synthetic data only. No real customers, employees, or production records.
- Document upload parses text-based files (`.txt`, `.eml`, `.md`, `.csv`, `.json`), not binary OCR.
- Role switching is a representative demo login, not enterprise SSO.
- The LLM is advisory only; deterministic rules own validation, RBAC, scoring, and state transitions.
- Every valid return requires manager confirmation before moving to `COMPLETED`.

## Roles

| Role | Can submit | Can approve | Sees |
| --- | --- | --- | --- |
| Customer Service | Yes | No | Own cases |
| Store Associate | Yes | No | Own cases |
| Store Manager | No | Yes, store `S01` | Store `S01` cases and dashboard |
| Ops Manager | No | No | All cases and dashboard |

## Local Run

```bash
cd /Users/vikashkumar/Documents/Vikash-Hackathon
.venv/bin/pip install -r requirements.txt
npm --prefix frontend install
npm --prefix frontend run build
.venv/bin/python -m unittest tests.test_workflow -v
STORE_BACKEND=sqlite .venv/bin/uvicorn server:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`.

For frontend hot-reload during development:

```bash
# Terminal 1 (API)
STORE_BACKEND=sqlite .venv/bin/uvicorn server:app --reload --port 8000

# Terminal 2 (Vite React dev server with /api proxy)
npm --prefix frontend run dev
```

## Databricks Deployment

`app.yaml` launches `uvicorn server:app --host 0.0.0.0 --port 8000` with `STORE_BACKEND=databricks` and serves the pre-built `frontend/dist` bundle directly.

Local deploy:

```bash
DATABRICKS_CONFIG_PROFILE=diggibyte-hackathon bash scripts/deploy_databricks_app.sh
```

## GitHub and production pipeline

Source repository: [https://github.com/vikash-diggibyt/Vikash-hackathon](https://github.com/vikash-diggibyt/Vikash-hackathon)

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `.github/workflows/ci.yml` | Push or pull request to `main` | Runs unit tests and builds the React frontend |
| `.github/workflows/deploy-prod.yml` | **Actions → Deploy production → Run workflow**, or a push to `main` after secrets exist | Tests, builds, syncs source to Databricks, and deploys `vikash-hackathon`. A push is skipped until `DATABRICKS_HOST` is set. |

Add these GitHub Actions secrets before the first production deploy:

| Secret | Purpose |
| --- | --- |
| `DATABRICKS_HOST` | `https://diggibyte.databricks.com` |
| `DATABRICKS_TOKEN` | Personal access token with permission to sync the workspace folder and deploy the app |
| `DATABRICKS_CLIENT_ID` | Optional service-principal client id, used when no token is set |
| `DATABRICKS_CLIENT_SECRET` | Optional service-principal secret, used when no token is set |

The deploy identity needs write access to `/Workspace/Users/vikash.kumar@diggibyte.com/returns-desk` and `CAN MANAGE` on the Databricks App. The pipeline does not create catalogs, grant Unity Catalog privileges, or change warehouse bindings.

Deployed tables live in `diggibyte_ai_day_hackathon.default` with prefix `vk_returns_` because the app service principal could not receive `USE CATALOG` on the Terraform-managed `vikash_kumar` catalog. Grants are in [scripts/grant_app_access.sql](scripts/grant_app_access.sql) and seed SQL is in [scripts/seed_hackathon_tables.sql](scripts/seed_hackathon_tables.sql). To load at least 500 synthetic rows into each deployed table without deleting live cases, run `python scripts/load_demo_volume.py --profile diggibyte-hackathon`.

## Tests

```bash
.venv/bin/python -m unittest tests.test_workflow -v
```

11 automated tests cover extraction, happy-path approval, exception rejection, unsupported & unknown intent handling, 30-day repeat-returner logic, RBAC denials, risk factors, and scoped dashboards.
