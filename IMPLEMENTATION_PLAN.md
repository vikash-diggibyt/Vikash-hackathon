# Implementation plan

Status as of 19 December 2026. The core retail returns journey is already implemented. This plan tracks remaining hackathon work without changing the working application unless a later phase is approved.

## Current status

| Area | Status | Evidence |
| --- | --- | --- |
| Request submit, extraction, lookup | Complete | `app.py`, `extract.py`, `store.py` |
| Exception flags and risk score | Complete | `scoring.py` |
| Advisory AI suggestion with fallback | Complete | `llm.py` |
| Human approval gate | Complete | `workflow.py`, `rbac.py` |
| Audit trail | Complete | `store.py`, case view |
| Ops dashboard | Complete | `workflow.dashboard` |
| Local unit tests | Complete | 7 tests in `tests/test_workflow.py` passed |
| README, architecture, demo notes | Complete | Existing markdown files |
| Required hackathon docs and Cursor rules | Complete | This documentation pass |
| Demo video | Remaining | Not in the repository |
| Presentation | Remaining | Not in the repository |
| Git repository | Remaining | Folder is not a git repo |

## Phase order

Follow this order. Do not skip a dependency check.

### Phase 0 — Repository inspection

- Inspected the actual Streamlit returns desk
- Confirmed the factory SCADA brief does not match this workspace
- Documented architecture, data, and remaining gaps

### Phase 1 — Data contract and schema validation

- Confirm Unity Catalog tables and columns against [DATA_DICTIONARY.md](DATA_DICTIONARY.md)
- Confirm local SQLite seed rows match the same contract
- Do not rename or drop tables without approval

### Phase 2 — Data quality validation

- Check missing order ids, policy coverage, and receipt flags
- Keep invalid requests visible as `NEEDS_INFO` or `UNSUPPORTED`
- Do not silently drop bad requests

### Phase 3 — Scoring dataset review

- Review the transparent risk formula
- Keep the score explainable in the case view
- Do not replace it with an unvalidated model

### Phase 4 — Model or LLM evaluation

- Confirm the deployed model name and fallback path
- Record `ai_source` on every case
- Do not invent summaries when the model is unavailable

### Phase 5 — Persistence path

- Local SQLite for tests
- Databricks SQL for the deployed app
- Keep writes limited to `return_requests` and `audit_events`

### Phase 6 — Service behaviour

- Preserve submit, decide, list, and dashboard behaviour
- Keep parameterized queries
- Keep credentials server-side

### Phase 7 — UI

- Preserve the three existing pages
- Keep loading, error, and empty states
- Do not add a second chatbot

### Phase 8 — Grounded explanations

- AI summaries must use retrieved order, policy, and score context
- Reports or presentation text must use actual case and dashboard values

### Phase 9 — Testing and submission

- Re-run unit tests
- Rehearse the demo script
- Prepare video and presentation
- Update known limitations

## Remaining work after this documentation pass

1. Record the demo video
2. Prepare the presentation
3. Add GitHub Actions secrets, then run the production deploy workflow

## Approval rule

Do not start the next major phase, deploy, or change production data without explicit approval.
