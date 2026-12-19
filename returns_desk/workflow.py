from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Dict, Optional

from returns_desk.config import ROLES
from returns_desk.extract import extract_fields
from returns_desk.llm import suggest_next_step
from returns_desk.rbac import AccessDenied, assert_can_decide, assert_can_view, can_submit, visible_requests
from returns_desk.scoring import score_request
from returns_desk.store import flags_from_text, flags_to_text, get_store


def _now() -> str:
    return datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")


def _new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class WorkflowService:
    def __init__(self, store=None):
        self.store = store or get_store()

    def submit(
        self,
        role: str,
        raw_text: str,
        store_id: Optional[str] = None,
        user_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not can_submit(role):
            self.store.add_audit("NONE", role, ROLES.get(role, {}).get("actor_name", role), "DENY", "Submit not allowed")
            raise AccessDenied("This role cannot submit return requests.")

        actor = ROLES[role]["actor_name"]
        extracted = extract_fields(raw_text)
        request_id = _new_id("RET")
        order = self.store.get_order(extracted["order_id"]) if extracted.get("order_id") else None
        resolved_store = store_id or (order or {}).get("store_id") or ROLES[role].get("store_id") or "S01"
        policy = self.store.get_policy(resolved_store)
        customer_id = (order or {}).get("customer_id")
        prior = self.store.count_recent_returns(customer_id) if customer_id else 0
        scored = score_request(extracted, order, policy, prior)
        suggestion = suggest_next_step(raw_text, extracted, scored, order, policy, user_token=user_token)

        payload = {
            "request_id": request_id,
            "created_at": _now(),
            "updated_at": _now(),
            "requester_role": role,
            "requester_name": actor,
            "store_id": resolved_store,
            "raw_text": raw_text,
            "order_id": extracted.get("order_id"),
            "sku": extracted.get("sku"),
            "amount": extracted.get("amount"),
            "purchase_date": extracted.get("purchase_date"),
            "reason": extracted.get("reason"),
            "customer_id": customer_id,
            "extraction_notes": extracted.get("extraction_notes"),
            "classification": scored["classification"],
            "priority": scored["priority"],
            "risk_score": scored["risk_score"],
            "risk_rationale": scored["risk_rationale"],
            "exception_flags": flags_to_text(scored["exception_flags"]),
            "status": scored["status"],
            "ai_summary": suggestion["ai_summary"],
            "ai_suggested_action": suggestion["ai_suggested_action"],
            "ai_source": suggestion["ai_source"],
            "decision": None,
            "decision_note": None,
            "decided_by": None,
            "decided_at": None,
        }
        self.store.insert_request(payload)
        self.store.add_audit(request_id, role, actor, "SUBMIT", "Request submitted")
        self.store.add_audit(request_id, "system", "extractor", "EXTRACT", extracted.get("extraction_notes") or "")
        self.store.add_audit(
            request_id,
            "system",
            "scoring",
            "CLASSIFY",
            f"{scored['classification']} {scored['priority']} risk {scored['risk_score']}",
        )
        self.store.add_audit(
            request_id,
            "system",
            "assistant",
            "AI_SUGGEST",
            f"{suggestion['ai_suggested_action']} via {suggestion['ai_source']}",
        )
        self.store.add_audit(request_id, "system", "workflow", "STATUS", scored["status"])
        payload["exception_flags"] = scored["exception_flags"]
        payload["risk_factors"] = scored.get("risk_factors") or []
        payload["order"] = order
        payload["policy"] = policy
        payload["extracted"] = extracted
        return payload

    def preview_request(self, raw_text: str) -> Dict[str, Any]:
        extracted = extract_fields(raw_text)
        order = self.store.get_order(extracted["order_id"]) if extracted.get("order_id") else None
        resolved_store = (order or {}).get("store_id")
        policy = self.store.get_policy(resolved_store) if resolved_store else None
        customer_id = (order or {}).get("customer_id")
        prior = self.store.count_recent_returns(customer_id) if customer_id else 0
        scored = score_request(extracted, order, policy, prior)
        return {
            "extracted": extracted,
            "order": order,
            "policy": policy,
            "preview_score": scored,
            "prior_return_count": prior,
        }

    def list_orders(self) -> list:
        return self.store.list_orders()

    def list_policies(self) -> list:
        return self.store.list_policies()

    def list_audit_log(self, role: str, request_id: Optional[str] = None) -> list:
        visible = {r["request_id"] for r in self.list_cases(role)}
        events = self.store.list_audit(request_id)
        if role == "ops_manager":
            return events
        return [e for e in events if e.get("request_id") in visible]

    def list_cases(self, role: str) -> list:
        actor = ROLES[role]["actor_name"]
        rows = self.store.list_requests()
        visible = visible_requests(role, actor, rows)
        for row in visible:
            row["exception_flags"] = flags_from_text(row.get("exception_flags"))
        return visible

    def get_case(self, role: str, request_id: str) -> Dict[str, Any]:
        actor = ROLES[role]["actor_name"]
        row = self.store.get_request(request_id)
        if not row:
            raise AccessDenied("Case not found.")
        try:
            assert_can_view(role, actor, row)
        except AccessDenied:
            self.store.add_audit(request_id, role, actor, "DENY", "View not allowed")
            raise
        row["exception_flags"] = flags_from_text(row.get("exception_flags"))
        row["order"] = self.store.get_order(row["order_id"]) if row.get("order_id") else None
        row["policy"] = self.store.get_policy(row["store_id"]) if row.get("store_id") else None
        row["audit"] = self.store.list_audit(request_id)
        extracted = extract_fields(row.get("raw_text") or "")
        customer_id = (row["order"] or {}).get("customer_id")
        prior = self.store.count_recent_returns(customer_id) if customer_id else 0
        recomputed = score_request(extracted, row["order"], row["policy"], prior)
        row["risk_factors"] = recomputed.get("risk_factors") or []
        row["extracted"] = extracted
        return row

    def decide(self, role: str, request_id: str, decision: str, note: str) -> Dict[str, Any]:
        actor = ROLES[role]["actor_name"]
        row = self.store.get_request(request_id)
        if not row:
            raise AccessDenied("Case not found.")
        try:
            assert_can_decide(role, row)
        except AccessDenied as exc:
            self.store.add_audit(request_id, role, actor, "DENY", str(exc))
            raise
        if decision not in ("APPROVED", "REJECTED"):
            raise ValueError("Decision must be APPROVED or REJECTED.")
        if not (note or "").strip():
            raise ValueError("A decision note is required.")

        new_status = "COMPLETED" if decision == "APPROVED" else "REJECTED"
        self.store.update_request(
            request_id,
            {
                "status": new_status,
                "decision": decision,
                "decision_note": note.strip(),
                "decided_by": actor,
                "decided_at": _now(),
                "updated_at": _now(),
            },
        )
        self.store.add_audit(request_id, role, actor, decision, note.strip())
        self.store.add_audit(request_id, "system", "workflow", "STATUS", new_status)
        return self.get_case(role, request_id)

    def dashboard(self, role: str) -> Dict[str, Any]:
        if role not in ("ops_manager", "store_manager"):
            self.store.add_audit("NONE", role, ROLES.get(role, {}).get("actor_name", role), "DENY", "Dashboard not allowed")
            raise AccessDenied("Dashboard is available to store manager and ops manager.")
        if role == "store_manager":
            store_id = ROLES[role]["store_id"]
            rows = [r for r in self.store.list_requests() if r.get("store_id") == store_id]
            for row in rows:
                row["exception_flags"] = flags_from_text(row.get("exception_flags"))
        else:
            rows = self.list_cases("ops_manager")

        total = len(rows)
        by_status: Dict[str, int] = {}
        by_class: Dict[str, int] = {}
        by_priority: Dict[str, int] = {}
        by_store: Dict[str, int] = {}
        by_flag: Dict[str, int] = {}
        risk_scores = []
        exception_count = 0
        turnaround_hours = []
        pending = 0
        for row in rows:
            status = row.get("status") or "UNKNOWN"
            by_status[status] = by_status.get(status, 0) + 1
            klass = row.get("classification") or "UNKNOWN"
            by_class[klass] = by_class.get(klass, 0) + 1
            prio = row.get("priority") or "P3"
            by_priority[prio] = by_priority.get(prio, 0) + 1
            st_id = row.get("store_id") or "UNASSIGNED"
            by_store[st_id] = by_store.get(st_id, 0) + 1
            risk = row.get("risk_score")
            if risk is not None:
                risk_scores.append(float(risk))
            flags = row.get("exception_flags") or []
            if flags:
                exception_count += 1
                for flag in flags:
                    by_flag[flag] = by_flag.get(flag, 0) + 1
            if status == "PENDING_APPROVAL":
                pending += 1
            created = str(row.get("created_at") or "")
            decided = str(row.get("decided_at") or row.get("updated_at") or "")
            if status in ("COMPLETED", "REJECTED") and created and decided:
                try:
                    start = datetime.fromisoformat(created.replace(" ", "T")[:19])
                    end = datetime.fromisoformat(decided.replace(" ", "T")[:19])
                    turnaround_hours.append(max((end - start).total_seconds() / 3600.0, 0))
                except ValueError:
                    pass
        avg_tat = round(sum(turnaround_hours) / len(turnaround_hours), 2) if turnaround_hours else 0
        avg_risk = round(sum(risk_scores) / len(risk_scores), 1) if risk_scores else 0
        active_statuses = {
            k: v for k, v in by_status.items() if k in ("PENDING_APPROVAL", "NEEDS_INFO") and v > 0
        }
        bottleneck = max(active_statuses, key=active_statuses.get) if active_statuses else "CLEAR"
        return {
            "total": total,
            "pending_approval": pending,
            "completed_count": by_status.get("COMPLETED", 0),
            "rejected_count": by_status.get("REJECTED", 0),
            "needs_info_count": by_status.get("NEEDS_INFO", 0),
            "unsupported_count": by_status.get("UNSUPPORTED", 0),
            "exception_count": exception_count,
            "exception_rate": round((exception_count / total) * 100, 1) if total else 0,
            "avg_turnaround_hours": avg_tat,
            "avg_risk_score": avg_risk,
            "estimated_hours_saved": round((total * 8) / 60.0, 1),
            "by_status": by_status,
            "by_classification": by_class,
            "by_priority": by_priority,
            "by_store": by_store,
            "by_flag": by_flag,
            "bottleneck_status": bottleneck,
            "rows": rows,
        }
