from __future__ import annotations

from typing import Any, Dict, List

from returns_desk.config import ROLES


class AccessDenied(Exception):
    pass


def role_config(role: str) -> Dict[str, Any]:
    if role not in ROLES:
        raise AccessDenied(f"Unknown role: {role}")
    return ROLES[role]


def can_submit(role: str) -> bool:
    return bool(role_config(role)["can_submit"])


def can_approve(role: str) -> bool:
    return bool(role_config(role)["can_approve"])


def can_dashboard(role: str) -> bool:
    return bool(role_config(role)["can_dashboard"])


def visible_requests(role: str, actor_name: str, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    cfg = role_config(role)
    if cfg["can_view_all"] or cfg["can_dashboard"] and role == "ops_manager":
        return rows
    if cfg["can_approve"]:
        store_id = cfg.get("store_id")
        return [r for r in rows if r.get("store_id") == store_id]
    return [r for r in rows if r.get("requester_name") == actor_name]


def assert_can_view(role: str, actor_name: str, request_row: Dict[str, Any]) -> None:
    visible_ids = {r["request_id"] for r in visible_requests(role, actor_name, [request_row])}
    if request_row["request_id"] not in visible_ids:
        raise AccessDenied("You do not have permission to view this case.")


def assert_can_decide(role: str, request_row: Dict[str, Any]) -> None:
    cfg = role_config(role)
    if not cfg["can_approve"]:
        raise AccessDenied("Only a store manager can approve or reject a return.")
    if cfg.get("store_id") and request_row.get("store_id") != cfg["store_id"]:
        raise AccessDenied("Managers can decide only cases for their store.")
    if request_row.get("status") != "PENDING_APPROVAL":
        raise AccessDenied("Only cases waiting for approval can be decided.")
