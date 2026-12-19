from __future__ import annotations

import os
from datetime import date

APP_TITLE = "Retail Returns Exception Desk"
AS_OF_DATE = date.fromisoformat(os.getenv("AS_OF_DATE", "2026-12-19"))

UC_CATALOG = os.getenv("UC_CATALOG", "vikash_kumar")
UC_SCHEMA = os.getenv("UC_SCHEMA", "returns_desk")
UC_TABLE_PREFIX = os.getenv("UC_TABLE_PREFIX", "")
STORE_BACKEND = os.getenv("STORE_BACKEND", "sqlite").lower()
SQLITE_PATH = os.getenv("SQLITE_PATH", os.path.join(os.path.dirname(__file__), "..", "data", "returns_desk.db"))

LAKEVIEW_DASHBOARD_URL = os.getenv(
    "LAKEVIEW_DASHBOARD_URL",
    "https://diggibyte.databricks.com/dashboardsv3/01f1fb80bd631e8da5ebcaa5b2cdb199/published?o=7474644116043573",
)
LAKEVIEW_EDIT_URL = os.getenv(
    "LAKEVIEW_EDIT_URL",
    "https://diggibyte.databricks.com/sql/dashboardsv3/01f1fb80bd631e8da5ebcaa5b2cdb199",
)

ROLES = {
    "customer_service": {
        "label": "Customer Service",
        "actor_name": "Priya Nair",
        "store_id": None,
        "can_submit": True,
        "can_approve": False,
        "can_view_all": False,
        "can_dashboard": False,
    },
    "store_associate": {
        "label": "Store Associate",
        "actor_name": "Arjun Das",
        "store_id": "S01",
        "can_submit": True,
        "can_approve": False,
        "can_view_all": False,
        "can_dashboard": False,
    },
    "store_manager": {
        "label": "Store Manager",
        "actor_name": "Leela Krishnan",
        "store_id": "S01",
        "can_submit": False,
        "can_approve": True,
        "can_view_all": False,
        "can_dashboard": True,
    },
    "ops_manager": {
        "label": "Ops Manager",
        "actor_name": "Farhan Ali",
        "store_id": None,
        "can_submit": False,
        "can_approve": False,
        "can_view_all": True,
        "can_dashboard": True,
    },
}

SAMPLE_REQUESTS = {
    "Happy path: in-policy tee return": (
        "Please process a return for order ORD-1001. SKU SKU-TEE-01, amount 49.00, "
        "purchased on 2026-12-10. Reason: size too small. Receipt attached."
    ),
    "Exception: high amount and old purchase": (
        "Customer wants a refund for ORD-1002, SKU SKU-JKT-09, amount 249.00, "
        "purchase date 2026-11-01. Reason: changed mind."
    ),
    "Exception: missing receipt": (
        "Return request for order ORD-1004. SKU SKU-BAG-02 amount 35.00 purchased 2026-12-12. "
        "Reason: damaged strap. No receipt available."
    ),
    "Unsupported request": (
        "Please change payroll bank details for employee E-441 and approve overtime."
    ),
    "Invalid: missing order id": (
        "I want to return a jacket I bought last month. It does not fit."
    ),
}
