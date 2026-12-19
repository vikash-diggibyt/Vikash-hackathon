from __future__ import annotations

import pandas as pd
import streamlit as st

from returns_desk.config import APP_TITLE, ROLES, SAMPLE_REQUESTS, STORE_BACKEND
from returns_desk.rbac import AccessDenied
from returns_desk.workflow import WorkflowService

st.set_page_config(page_title=APP_TITLE, layout="wide")


@st.cache_resource
def get_service() -> WorkflowService:
    return WorkflowService()


def _status_color(status: str) -> str:
    return {
        "PENDING_APPROVAL": "orange",
        "COMPLETED": "green",
        "REJECTED": "red",
        "NEEDS_INFO": "blue",
        "UNSUPPORTED": "gray",
    }.get(status, "gray")


def render_header(role: str) -> None:
    cfg = ROLES[role]
    st.title(APP_TITLE)
    st.caption(
        "Extract return details, flag policy exceptions, recommend a next step, "
        "and wait for a human before any refund decision."
    )
    st.info(
        f"Signed in as **{cfg['label']}** ({cfg['actor_name']}). "
        f"Data backend: `{STORE_BACKEND}`. Synthetic data only."
    )


def page_submit(service: WorkflowService, role: str) -> None:
    st.subheader("Submit a return request")
    if not ROLES[role]["can_submit"]:
        st.warning("This role cannot submit requests. Switch to Customer Service or Store Associate.")
        return

    sample = st.selectbox("Load a demo request", ["(custom)"] + list(SAMPLE_REQUESTS.keys()))
    default_text = SAMPLE_REQUESTS.get(sample, "")
    with st.form("submit_form"):
        raw_text = st.text_area("Invoice, email or request text", value=default_text, height=180)
        submitted = st.form_submit_button("Validate and open case")
    if not submitted:
        return
    if not (raw_text or "").strip():
        st.error("Enter the request text before submitting.")
        return
    try:
        result = service.submit(role, raw_text.strip())
    except Exception as exc:
        if exc.__class__.__name__ == "AccessDenied":
            st.error(str(exc))
            return
        st.error(f"Could not process the request: {exc}")
        return

    st.success(f"Case {result['request_id']} created with status {result['status']}.")
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Classification", result["classification"])
    c2.metric("Priority", result["priority"])
    c3.metric("Risk score", result["risk_score"])
    c4.metric("Status", result["status"])
    st.write("**Extraction:**", result.get("extraction_notes"))
    st.write("**Risk rationale:**", result.get("risk_rationale"))
    flags = result.get("exception_flags") or []
    st.write("**Exception flags:**", ", ".join(flags) if flags else "None")
    st.write("**AI summary:**", result.get("ai_summary"))
    st.write("**Suggested next step:**", result.get("ai_suggested_action"))
    if result.get("status") == "PENDING_APPROVAL":
        st.caption(f"AI source: {result.get('ai_source')}. A manager must still approve or reject.")
    elif result.get("status") == "UNSUPPORTED":
        st.caption(f"AI source: {result.get('ai_source')}. No approval path was opened.")
    else:
        st.caption(f"AI source: {result.get('ai_source')}. The case stopped for more information.")


def page_queue(service: WorkflowService, role: str) -> None:
    st.subheader("Case queue")
    try:
        rows = service.list_cases(role)
    except Exception as exc:
        if exc.__class__.__name__ == "AccessDenied":
            st.error(str(exc))
            return
        st.error(f"Could not load the queue: {exc}")
        return
    if not rows:
        st.info("No cases are visible for this role yet.")
        return
    frame = pd.DataFrame(rows)
    show_cols = [
        c
        for c in [
            "request_id",
            "created_at",
            "store_id",
            "order_id",
            "classification",
            "priority",
            "risk_score",
            "status",
            "requester_name",
        ]
        if c in frame.columns
    ]
    st.dataframe(frame[show_cols], use_container_width=True, hide_index=True)

    request_id = st.selectbox("Open case", [r["request_id"] for r in rows])
    if not request_id:
        return
    try:
        case = service.get_case(role, request_id)
    except Exception as exc:
        if exc.__class__.__name__ == "AccessDenied":
            st.error(str(exc))
            return
        st.error(f"Could not open the case: {exc}")
        return

    st.markdown(f"### {case['request_id']} · :{_status_color(case['status'])}[{case['status']}]")
    left, right = st.columns(2)
    with left:
        st.write("**Request text**")
        st.code(case.get("raw_text") or "")
        st.write("**Extracted fields**")
        st.json(
            {
                "order_id": case.get("order_id"),
                "sku": case.get("sku"),
                "amount": case.get("amount"),
                "purchase_date": str(case.get("purchase_date") or ""),
                "reason": case.get("reason"),
                "customer_id": case.get("customer_id"),
                "notes": case.get("extraction_notes"),
            }
        )
        st.write("**Reference order**")
        st.json(case.get("order") or {"message": "No matching order"})
        st.write("**Store policy**")
        st.json(case.get("policy") or {"message": "No policy found"})
    with right:
        st.metric("Risk score", case.get("risk_score"))
        st.write("**Classification / priority:**", case.get("classification"), "/", case.get("priority"))
        st.write("**Risk rationale:**", case.get("risk_rationale"))
        flags = case.get("exception_flags") or []
        st.write("**Exception flags:**", ", ".join(flags) if flags else "None")
        st.write("**AI summary:**", case.get("ai_summary"))
        st.write("**Suggested next step:**", case.get("ai_suggested_action"))
        st.caption(f"AI source: {case.get('ai_source')}")
        if case.get("decision"):
            st.write("**Decision:**", case.get("decision"), "—", case.get("decision_note"))

        if ROLES[role]["can_approve"] and case.get("status") == "PENDING_APPROVAL":
            with st.form("decision_form"):
                note = st.text_input("Decision note", placeholder="Why are you approving or rejecting?")
                approve = st.form_submit_button("Approve refund path")
                reject = st.form_submit_button("Reject return")
            try:
                if approve:
                    service.decide(role, request_id, "APPROVED", note)
                    st.success("Approved. Case moved to COMPLETED.")
                    st.rerun()
                if reject:
                    service.decide(role, request_id, "REJECTED", note)
                    st.warning("Rejected. No refund path was opened.")
                    st.rerun()
            except ValueError as exc:
                st.error(str(exc))
            except Exception as exc:
                if exc.__class__.__name__ == "AccessDenied":
                    st.error(str(exc))
                else:
                    st.error(f"Could not record the decision: {exc}")
        elif case.get("status") == "PENDING_APPROVAL":
            st.info("Waiting for store manager approval. AI cannot complete this case.")

    st.write("**Audit history**")
    audit = pd.DataFrame(case.get("audit") or [])
    if audit.empty:
        st.caption("No audit events yet.")
    else:
        st.dataframe(audit, use_container_width=True, hide_index=True)


def page_dashboard(service: WorkflowService, role: str) -> None:
    st.subheader("Operations dashboard")
    try:
        metrics = service.dashboard(role)
    except Exception as exc:
        if exc.__class__.__name__ == "AccessDenied":
            st.error(str(exc))
            return
        st.error(f"Could not load the dashboard: {exc}")
        return
    k1, k2, k3, k4, k5 = st.columns(5)
    k1.metric("Volume", metrics["total"])
    k2.metric("Pending approval", metrics["pending_approval"])
    k3.metric("Exception rate %", metrics["exception_rate"])
    k4.metric("Avg turnaround (hrs)", metrics["avg_turnaround_hours"])
    k5.metric("Bottleneck", metrics["bottleneck_status"])

    left, right = st.columns(2)
    with left:
        st.write("**Cases by status**")
        st.bar_chart(pd.Series(metrics["by_status"], name="cases"))
    with right:
        st.write("**Cases by classification**")
        st.bar_chart(pd.Series(metrics["by_classification"], name="cases"))
    st.write(
        "Bottleneck is the status with the most cases. Pending approval is the usual delay "
        "because refunds cannot move without a manager."
    )
    st.dataframe(pd.DataFrame(metrics["rows"]), use_container_width=True, hide_index=True)


def main() -> None:
    service = get_service()
    with st.sidebar:
        st.header("Role")
        role = st.selectbox(
            "Select a representative role",
            list(ROLES.keys()),
            format_func=lambda key: ROLES[key]["label"],
        )
        page = st.radio("Go to", ["Submit request", "Case queue", "Dashboard"])
        st.markdown(
            """
            **Demo path**
            1. Customer Service submits a sample return
            2. Review extraction, risk and AI suggestion
            3. Store Manager approves or rejects
            4. Ops Manager opens the dashboard
            """
        )
    render_header(role)
    if page == "Submit request":
        page_submit(service, role)
    elif page == "Case queue":
        page_queue(service, role)
    else:
        page_dashboard(service, role)


if __name__ == "__main__":
    main()
