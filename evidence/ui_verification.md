# UI verification — 19 Dec 2026

## Local Streamlit

Local run at `http://127.0.0.1:8501` with SQLite and live Databricks LLM.

### Happy path

- Role: Customer Service
- Submitted ORD-1001 tee return
- Case `RET-60F207FC` opened as `PENDING_APPROVAL`, `STANDARD_RETURN`, risk 10
- AI source: `databricks:system.ai.claude-haiku-5-5`
- Store Manager approved with note `Within policy, confirm refund path.`
- Status became `COMPLETED`
- Audit included SUBMIT, EXTRACT, CLASSIFY, AI_SUGGEST, APPROVED, STATUS

### Exception reject

- Submitted ORD-1002 jacket refund
- Case `RET-745FDB7F` flagged `OUTSIDE_WINDOW` and `AMOUNT_ABOVE_LIMIT`, risk 65
- Suggested next step: `ROUTE_TO_MANAGER`
- Store Manager rejected with note `Outside return window and above amount limit.`
- Status became `REJECTED`

### Safe stops

- Unsupported payroll request created `RET-F12F96DF` with status `UNSUPPORTED`
- Missing order id created `RET-23770ADA` with status `NEEDS_INFO`
- Store Manager submit page showed: this role cannot submit requests
- Customer Service dashboard showed: `Dashboard is available to store manager and ops manager.`

### Dashboard

Ops Manager dashboard showed:

- Volume 4
- Pending approval 0
- Exception rate 75.0
- Average turnaround 0.03 hours
- Status mix: COMPLETED, REJECTED, UNSUPPORTED, NEEDS_INFO

## Deployed Databricks App

URL: `https://vikash-hackathon-7474644116043573.aws.databricksapps.com`

First visit after `ai-gateway` scope was added showed a Databricks consent screen. After Authorize, the app loaded with `Data backend: databricks`.

### Live model path

- Customer Service submitted ORD-1001
- Case `RET-FCDBF19F` opened as `PENDING_APPROVAL`
- Repeated demo submits of the same customer made this an `EXCEPTION_RETURN` with `REPEAT_RETURNER`, risk 30
- Case view showed extracted fields, order `ORD-1001`, Cotton Tee, and store `S01` policy
- AI source: `databricks:system.ai.claude-haiku-5-5`
- Suggested next step: `ROUTE_TO_MANAGER`
- Store Manager approved with note `Repeat-returner exception reviewed. Confirm refund path.`
- Status became `COMPLETED`
- Audit included SUBMIT, EXTRACT, CLASSIFY, AI_SUGGEST, PENDING_APPROVAL, APPROVED, COMPLETED

### Earlier deployed checks

- Happy path `RET-1724368D` was approved to `COMPLETED` before the live model path was working
- Unsupported payroll request `RET-AB28C405` stopped at `UNSUPPORTED` with no approval path
- Missing-field requests `RET-82F4B554` and `RET-406651DD` stopped at `NEEDS_INFO`

### Dashboard

Ops Manager dashboard after the live-model approval showed:

- Volume 11
- Pending approval 4
- Exception rate 63.6
- Average turnaround 3.73 hours
- Bottleneck `PENDING_APPROVAL`

## Automated tests

`python -m unittest tests.test_workflow -v` — 7 tests passed.

`scripts/run_local_evidence.py` wrote `evidence/workflow_evidence.json`.
