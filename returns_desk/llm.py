from __future__ import annotations

import json
import os
import time
from typing import Any, Dict, Optional, Tuple


def _fallback(extracted: Dict[str, Any], scored: Dict[str, Any], order: Optional[Dict[str, Any]]) -> Dict[str, str]:
    flags = scored.get("exception_flags") or []
    if scored.get("status") == "UNSUPPORTED":
        summary = "This request is not a return or refund. The desk will not open an approval path."
        action = "DECLINE_UNSUPPORTED"
    elif scored.get("status") == "NEEDS_INFO":
        summary = "The request is incomplete or the order could not be matched. Ask the requester for the missing details."
        action = "REQUEST_MORE_INFO"
    elif flags:
        summary = (
            f"Return for {extracted.get('order_id')} looks like an exception "
            f"({', '.join(flags)}). A manager must decide before any refund."
        )
        action = "ROUTE_TO_MANAGER"
    else:
        product = (order or {}).get("product_name") or extracted.get("sku")
        summary = (
            f"Standard return for {extracted.get('order_id')} ({product}). "
            "Policy checks passed, but a manager still confirms the refund."
        )
        action = "CONFIRM_STANDARD_RETURN"
    return {
        "ai_summary": summary,
        "ai_suggested_action": action,
        "ai_source": "deterministic_fallback",
    }


def _header_value(headers: Any, name: str) -> Optional[str]:
    if not headers:
        return None
    getter = getattr(headers, "get", None)
    if callable(getter):
        value = getter(name) or getter(name.lower()) or getter(name.title())
        if value:
            return str(value)
    try:
        for key in headers:
            if str(key).lower() == name.lower() and headers[key]:
                return str(headers[key])
    except Exception:
        return None
    return None


def _forwarded_user_token() -> Optional[str]:
    try:
        import streamlit as st

        headers = getattr(getattr(st, "context", None), "headers", None) or {}
        return _header_value(headers, "x-forwarded-access-token")
    except Exception:
        return None


def _org_id(cfg: Any) -> Optional[str]:
    return (
        os.getenv("DATABRICKS_ORG_ID")
        or os.getenv("DATABRICKS_WORKSPACE_ID")
        or getattr(cfg, "workspace_id", None)
    )


def _workspace_headers(user_token: Optional[str] = None) -> Tuple[Dict[str, str], str, str]:
    from databricks.sdk.core import Config

    cfg = Config()
    resolved_token = user_token or _forwarded_user_token()
    if resolved_token:
        headers = {"Authorization": f"Bearer {resolved_token}"}
        host = (os.getenv("DATABRICKS_HOST") or cfg.host or "").rstrip("/")
        auth_mode = "user_token"
    else:
        headers = dict(cfg.authenticate())
        host = (cfg.host or os.getenv("DATABRICKS_HOST") or "").rstrip("/")
        auth_mode = "app_identity"
    if host and not host.startswith("http"):
        host = "https://" + host
    headers["Content-Type"] = "application/json"
    org_id = _org_id(cfg)
    if org_id:
        headers["X-Databricks-Org-Id"] = str(org_id)
    return headers, host, auth_mode


def _apply_guardrails(scored: Dict[str, Any], action: str) -> str:
    if scored.get("status") == "UNSUPPORTED":
        return "DECLINE_UNSUPPORTED"
    if scored.get("status") == "NEEDS_INFO":
        return "REQUEST_MORE_INFO"
    if scored.get("exception_flags"):
        return "ROUTE_TO_MANAGER"
    return action


def _suggestion_from_content(
    content: str,
    scored: Dict[str, Any],
    allowed_actions: list,
    source: str,
) -> Optional[Dict[str, str]]:
    parsed = _parse_json(content)
    action = parsed.get("suggested_action")
    summary = parsed.get("summary")
    if action not in allowed_actions or not summary:
        return None
    return {
        "ai_summary": str(summary)[:800],
        "ai_suggested_action": _apply_guardrails(scored, str(action)),
        "ai_source": source,
    }


def _gateway_suggest(
    model: str,
    prompt: str,
    user_token: Optional[str] = None,
) -> Tuple[Optional[str], str]:
    import requests

    headers, host, auth_mode = _workspace_headers(user_token=user_token)
    response = requests.post(
        f"{host}/ai-gateway/mlflow/v1/chat/completions",
        headers=headers,
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": "Respond with compact JSON only."},
                {"role": "user", "content": prompt},
            ],
            "max_tokens": 800,
        },
        timeout=45,
    )
    if response.status_code >= 400:
        snippet = (response.text or "").replace("\n", " ")[:120]
        raise RuntimeError(f"HTTP {response.status_code} via {auth_mode}: {snippet}")
    content_type = (response.headers.get("content-type") or "").lower()
    if "json" not in content_type:
        raise RuntimeError(f"non-json gateway response via {auth_mode}")
    payload = response.json()
    content = ""
    choices = payload.get("choices") or []
    if choices:
        message = choices[0].get("message") or {}
        content = _content_text(message.get("content"))
    return content, f"databricks:{model}"


def _ai_query_suggest(model: str, prompt: str) -> Tuple[Optional[str], str]:
    warehouse_id = os.getenv("DATABRICKS_WAREHOUSE_ID", "").strip()
    if not warehouse_id:
        raise RuntimeError("warehouse unavailable")

    from databricks.sdk import WorkspaceClient
    from databricks.sdk.service.sql import StatementParameterListItem, StatementState

    client = WorkspaceClient()
    response = client.statement_execution.execute_statement(
        warehouse_id=warehouse_id,
        statement="SELECT ai_query(:model, :prompt) AS suggestion",
        parameters=[
            StatementParameterListItem(name="model", type="STRING", value=model),
            StatementParameterListItem(name="prompt", type="STRING", value=prompt),
        ],
        wait_timeout="50s",
    )
    statement_id = response.statement_id
    while response.status and response.status.state in (StatementState.PENDING, StatementState.RUNNING):
        time.sleep(0.4)
        response = client.statement_execution.get_statement(statement_id)
    state = response.status.state if response.status else None
    if state != StatementState.SUCCEEDED:
        error = ""
        if response.status and response.status.error:
            error = response.status.error.message or str(response.status.error)
        raise RuntimeError(f"ai_query failed ({state}): {error[:160]}")
    rows = (response.result.data_array if response.result else None) or []
    content = rows[0][0] if rows and rows[0] else ""
    return content, f"databricks:{model}:ai_query"


def suggest_next_step(
    raw_text: str,
    extracted: Dict[str, Any],
    scored: Dict[str, Any],
    order: Optional[Dict[str, Any]],
    policy: Optional[Dict[str, Any]],
    user_token: Optional[str] = None,
) -> Dict[str, str]:
    fallback = _fallback(extracted, scored, order)
    model = os.getenv("DATABRICKS_MODEL", "").strip()
    if not model:
        return fallback

    context = {
        "request_text": raw_text,
        "extracted": extracted,
        "order": order,
        "policy": policy,
        "classification": scored.get("classification"),
        "priority": scored.get("priority"),
        "risk_score": scored.get("risk_score"),
        "exception_flags": scored.get("exception_flags"),
        "risk_rationale": scored.get("risk_rationale"),
        "allowed_actions": [
            "CONFIRM_STANDARD_RETURN",
            "ROUTE_TO_MANAGER",
            "REQUEST_MORE_INFO",
            "DECLINE_UNSUPPORTED",
        ],
    }
    prompt = (
        "You are a retail returns assistant. Use only the approved context JSON. "
        "Do not invent order facts. Do not approve or reject a refund. "
        "Return JSON with keys summary and suggested_action. "
        "suggested_action must be one of the allowed_actions.\n\n"
        + json.dumps(context, default=str)
    )
    errors = []
    attempts = [
        ("gateway", lambda: _gateway_suggest(model, prompt, user_token=user_token)),
        ("ai_query", lambda: _ai_query_suggest(model, prompt)),
    ]
    for name, fn in attempts:
        try:
            content, source = fn()
            suggestion = _suggestion_from_content(content or "", scored, context["allowed_actions"], source)
            if suggestion:
                return suggestion
            errors.append(f"{name}:invalid_json")
        except Exception as exc:
            errors.append(f"{name}:{type(exc).__name__}:{str(exc)[:80]}")
    fallback["ai_source"] = "deterministic_fallback:" + " | ".join(errors)[:240]
    return fallback


def _content_text(content: Any) -> str:
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict):
                if item.get("text"):
                    parts.append(str(item.get("text")))
                elif item.get("content"):
                    parts.append(_content_text(item.get("content")))
        return "\n".join(part for part in parts if part)
    return str(content)


def _parse_json(content: str) -> Dict[str, Any]:
    text = (content or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.startswith("json"):
            text = text[4:]
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {}
    except json.JSONDecodeError:
        return {}
