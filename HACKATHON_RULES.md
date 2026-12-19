# Hackathon rules

This workspace is the **Retail Returns Exception Desk** for Diggibyte AI Day.

## Assigned problem

A retail team handles return and refund requests through email and spreadsheets. The solution must:

- Extract document details from request text
- Flag policy exceptions
- Route a human approval
- Keep role-aware access and an audit trail
- Show an operational dashboard
- Use AI only as an advisory step grounded in retrieved context

Synthetic data only. No real customer, employee, or production records.

## Official constraints

- Individual delivery in a three-hour sprint
- Working end-to-end journey over extra features
- Reproducible setup, sample inputs, and evidence
- AI must be meaningful and grounded
- Deterministic rules own validation, permissions, and state changes
- Human approval is required before a consequential refund decision

## Evaluation criteria

| Criteria | Weight |
| --- | ---: |
| Problem understanding | 10% |
| Technical implementation | 20% |
| Meaningful AI utilisation | 20% |
| Working functionality | 20% |
| Business value and innovation | 15% |
| Demo and presentation | 10% |
| Code quality and reproducibility | 5% |

## Mandatory deliverables

1. Complete source code
2. Short demo video
3. Concise presentation

The submission pack must also include README setup steps, sample data, architecture notes, and known limitations.

## Three-hour execution schedule

| Phase | Time | Focus |
| --- | --- | --- |
| Problem understanding | 15 min | Journey, roles, outputs, constraints |
| Core development | 120 min | One complete working path |
| Testing | 25 min | Happy path, exceptions, permissions, dashboard |
| Submission | 20 min | README, demo, presentation, limitations |

## Demo journey reviewers should reproduce

1. Sign in as Customer Service and submit a valid return
2. Show extraction, retrieved order and policy, risk rationale, and AI suggestion
3. Switch to Store Manager, approve or reject with a note
4. Show status change and audit history
5. Submit an unsupported request and an invalid request
6. Open the Ops Manager dashboard

## Out of scope

- Real email, ERP, CRM, payment, or inventory systems
- Production OCR
- Auto-refund without a manager
- Extra case types beyond returns, except one unsupported-request example
- Factory SCADA, OEE, or temperature forecasting work
