from __future__ import annotations

import csv
import io
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from returns_desk.config import (
    APP_TITLE,
    AS_OF_DATE,
    LAKEVIEW_DASHBOARD_URL,
    LAKEVIEW_EDIT_URL,
    ROLES,
    SAMPLE_REQUESTS,
    STORE_BACKEND,
    UC_CATALOG,
    UC_SCHEMA,
    UC_TABLE_PREFIX,
)
from returns_desk.rbac import AccessDenied
from returns_desk.workflow import WorkflowService

app = FastAPI(title=APP_TITLE, version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_service: Optional[WorkflowService] = None


def get_service() -> WorkflowService:
    global _service
    if _service is None:
        _service = WorkflowService()
    return _service


class PreviewPayload(BaseModel):
    raw_text: str = Field(default="")


class SubmitPayload(BaseModel):
    raw_text: str = Field(..., min_length=1)
    store_id: Optional[str] = None


class DecisionPayload(BaseModel):
    decision: str
    note: str


def _sso_required() -> bool:
    explicit = os.getenv("REQUIRE_DATABRICKS_SSO", "").strip().lower()
    if explicit in {"1", "true", "yes"}:
        return True
    if explicit in {"0", "false", "no"}:
        return False
    return STORE_BACKEND == "databricks"


def _extract_sso_user(request: Request) -> Dict[str, Any]:
    email = (
        request.headers.get("x-forwarded-email")
        or request.headers.get("x-forwarded-preferred-username")
        or ""
    ).strip()
    username = (
        request.headers.get("x-forwarded-user")
        or email
    ).strip()
    has_token = bool(request.headers.get("x-forwarded-access-token"))
    if email or username:
        resolved_email = email or username
        allowed_domains_raw = os.getenv("ALLOWED_EMAIL_DOMAINS", "").strip()
        if allowed_domains_raw:
            allowed_domains = {d.strip().lower() for d in allowed_domains_raw.split(",") if d.strip()}
            domain = resolved_email.split("@")[-1].lower() if "@" in resolved_email else ""
            if domain not in allowed_domains:
                raise HTTPException(
                    status_code=403,
                    detail=f"Email domain '{domain}' is not authorized for this application.",
                )
        return {
            "authenticated": True,
            "email": resolved_email,
            "display_name": resolved_email.split("@")[0].replace(".", " ").title(),
            "auth_mode": "databricks_sso",
            "has_gateway_token": has_token,
            "sso_required": _sso_required(),
        }
    return {
        "authenticated": False,
        "email": None,
        "display_name": None,
        "auth_mode": "databricks_sso" if _sso_required() else "local_dev",
        "has_gateway_token": has_token,
        "sso_required": _sso_required(),
    }


def require_auth(request: Request) -> Dict[str, Any]:
    user = _extract_sso_user(request)
    if _sso_required() and not user["authenticated"]:
        raise HTTPException(
            status_code=401,
            detail="Databricks SSO authentication is required. Open this app through your Databricks workspace.",
        )
    return user


def _resolve_role(x_role: Optional[str]) -> str:
    role = (x_role or "customer_service").strip()
    if role not in ROLES:
        raise HTTPException(status_code=403, detail=f"Unknown role: {role}")
    return role


@app.get("/api/auth/me")
def auth_me(request: Request) -> Dict[str, Any]:
    return _extract_sso_user(request)


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "app": APP_TITLE,
        "backend": STORE_BACKEND,
        "model": os.getenv("DATABRICKS_MODEL", "") or "deterministic_fallback",
        "as_of_date": AS_OF_DATE.isoformat(),
        "sso_required": _sso_required(),
    }


@app.get("/api/meta")
def meta(user: Dict[str, Any] = Depends(require_auth)) -> Dict[str, Any]:
    return {
        "title": APP_TITLE,
        "backend": STORE_BACKEND,
        "catalog": UC_CATALOG,
        "schema": UC_SCHEMA,
        "table_prefix": UC_TABLE_PREFIX,
        "model": os.getenv("DATABRICKS_MODEL", "") or "deterministic_fallback",
        "as_of_date": AS_OF_DATE.isoformat(),
        "sso_required": _sso_required(),
        "auth_user": user,
        "bi_dashboard_url": LAKEVIEW_DASHBOARD_URL,
        "bi_dashboard_edit_url": LAKEVIEW_EDIT_URL,
        "roles": [
            {
                "key": key,
                **cfg,
            }
            for key, cfg in ROLES.items()
        ],
        "samples": [
            {"label": label, "text": text}
            for label, text in SAMPLE_REQUESTS.items()
        ],
    }


@app.post("/api/extract/preview")
def extract_preview(
    payload: PreviewPayload,
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    return get_service().preview_request(payload.raw_text or "")


@app.post("/api/extract/upload")
async def extract_upload(
    file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    filename = file.filename or "document.txt"
    allowed = (".txt", ".eml", ".md", ".csv", ".json", ".log")
    if not filename.lower().endswith(allowed):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type. Upload one of: {', '.join(allowed)}",
        )
    content = await file.read()
    if len(content) > 512 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 512 KB limit.")
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = content.decode("latin-1", errors="replace")
    preview = get_service().preview_request(text)
    return {"filename": filename, "raw_text": text, **preview}


@app.get("/api/reference/orders")
def reference_orders(
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, List[Dict[str, Any]]]:
    return {"orders": get_service().list_orders()}


@app.get("/api/reference/policies")
def reference_policies(
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, List[Dict[str, Any]]]:
    return {"policies": get_service().list_policies()}


@app.post("/api/cases")
def submit_case(
    payload: SubmitPayload,
    x_role: Optional[str] = Header(default=None),
    x_forwarded_access_token: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    raw_text = payload.raw_text.strip()
    if not raw_text:
        raise HTTPException(status_code=400, detail="Request text cannot be empty.")
    try:
        return get_service().submit(
            role,
            raw_text,
            store_id=payload.store_id,
            user_token=x_forwarded_access_token,
        )
    except AccessDenied as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.get("/api/cases")
def list_cases(
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    try:
        rows = get_service().list_cases(role)
        return {"cases": rows}
    except AccessDenied as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.get("/api/cases/{request_id}")
def get_case(
    request_id: str,
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    try:
        return get_service().get_case(role, request_id)
    except AccessDenied as exc:
        status_code = 404 if str(exc) == "Case not found." else 403
        raise HTTPException(status_code=status_code, detail=str(exc)) from exc


@app.post("/api/cases/{request_id}/decision")
def decide_case(
    request_id: str,
    payload: DecisionPayload,
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    try:
        return get_service().decide(role, request_id, payload.decision.upper().strip(), payload.note)
    except AccessDenied as exc:
        status_code = 404 if str(exc) == "Case not found." else 403
        raise HTTPException(status_code=status_code, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/cases/{request_id}/audit.csv")
def export_case_audit_csv(
    request_id: str,
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> StreamingResponse:
    role = _resolve_role(x_role)
    try:
        case = get_service().get_case(role, request_id)
    except AccessDenied as exc:
        status_code = 404 if str(exc) == "Case not found." else 403
        raise HTTPException(status_code=status_code, detail=str(exc)) from exc
    output = io.StringIO()
    writer = csv.DictWriter(
        output,
        fieldnames=["event_id", "request_id", "created_at", "actor_role", "actor_name", "action", "detail"],
    )
    writer.writeheader()
    for ev in case.get("audit") or []:
        writer.writerow({k: ev.get(k, "") for k in writer.fieldnames})
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{request_id}_audit.csv"'},
    )


@app.get("/api/audit")
def list_audit(
    request_id: Optional[str] = Query(default=None),
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    try:
        events = get_service().list_audit_log(role, request_id=request_id)
        return {"events": events}
    except AccessDenied as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.get("/api/dashboard")
def dashboard(
    x_role: Optional[str] = Header(default=None),
    user: Dict[str, Any] = Depends(require_auth),
) -> Dict[str, Any]:
    role = _resolve_role(x_role)
    try:
        return get_service().dashboard(role)
    except AccessDenied as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


DIST_DIR = Path(__file__).parent / "frontend" / "dist"


@app.get("/favicon.svg")
def favicon_svg():
    icon = DIST_DIR / "favicon.svg"
    if icon.is_file():
        return FileResponse(str(icon), media_type="image/svg+xml")
    return JSONResponse(status_code=404, content={"detail": "Not found"})


@app.get("/favicon.ico")
def favicon_ico():
    icon = DIST_DIR / "favicon.svg"
    if icon.is_file():
        return FileResponse(str(icon), media_type="image/svg+xml")
    return JSONResponse(status_code=404, content={"detail": "Not found"})


if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(DIST_DIR / "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        return JSONResponse(status_code=404, content={"detail": "Not found"})
    if DIST_DIR.exists():
        candidate = (DIST_DIR / full_path).resolve()
        try:
            candidate.relative_to(DIST_DIR.resolve())
        except ValueError:
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        index = DIST_DIR / "index.html"
        if index.is_file():
            return FileResponse(str(index))
    return JSONResponse(
        status_code=200,
        content={
            "message": "API is running. Build the React frontend with `cd frontend && npm run build`.",
        },
    )
