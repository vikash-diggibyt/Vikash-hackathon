from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from returns_desk.config import AS_OF_DATE, SQLITE_PATH, STORE_BACKEND, UC_CATALOG, UC_SCHEMA, UC_TABLE_PREFIX

ORDER_SEED = [
    ("ORD-1001", "S01", "CUS-01", "Asha Patel", "SKU-TEE-01", "Cotton Tee", 49.00, "2026-12-10", 1, "CARD"),
    ("ORD-1002", "S01", "CUS-02", "Rohan Mehta", "SKU-JKT-09", "Winter Jacket", 249.00, "2026-11-01", 1, "CARD"),
    ("ORD-1003", "S01", "CUS-03", "Meera Shah", "SKU-SHOE-04", "Running Shoes", 89.00, "2026-12-05", 1, "CARD"),
    ("ORD-1004", "S02", "CUS-04", "Kabir Rao", "SKU-BAG-02", "Tote Bag", 35.00, "2026-12-12", 0, "UPI"),
    ("ORD-1005", "S02", "CUS-05", "Nisha Iyer", "SKU-WATCH-11", "Analog Watch", 129.00, "2026-12-08", 1, "CARD"),
    ("ORD-1006", "S01", "CUS-03", "Meera Shah", "SKU-TEE-01", "Cotton Tee", 49.00, "2026-12-01", 1, "CARD"),
    ("ORD-1007", "S01", "CUS-03", "Meera Shah", "SKU-HAT-07", "Wool Hat", 29.00, "2026-11-28", 1, "CARD"),
]
POLICY_SEED = [
    ("POL-S01", "S01", 30, 150.00, 2, 1, "Standard apparel returns within 30 days."),
    ("POL-S02", "S02", 14, 100.00, 2, 1, "Express store returns within 14 days."),
]


def _now() -> str:
    return datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")


def _row_to_dict(row: Any) -> Dict[str, Any]:
    if row is None:
        return {}
    if isinstance(row, dict):
        return dict(row)
    return dict(row)


class SqliteStore:
    def __init__(self, path: str = SQLITE_PATH):
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        self.path = path
        self._init()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS orders (
                  order_id TEXT PRIMARY KEY, store_id TEXT, customer_id TEXT, customer_name TEXT,
                  sku TEXT, product_name TEXT, amount REAL, purchase_date TEXT,
                  receipt_present INTEGER, payment_method TEXT
                );
                CREATE TABLE IF NOT EXISTS return_policies (
                  policy_id TEXT PRIMARY KEY, store_id TEXT, return_window_days INTEGER,
                  auto_review_amount_limit REAL, max_returns_30d INTEGER, receipt_required INTEGER, notes TEXT
                );
                CREATE TABLE IF NOT EXISTS return_requests (
                  request_id TEXT PRIMARY KEY, created_at TEXT, updated_at TEXT, requester_role TEXT,
                  requester_name TEXT, store_id TEXT, raw_text TEXT, order_id TEXT, sku TEXT, amount REAL,
                  purchase_date TEXT, reason TEXT, customer_id TEXT, extraction_notes TEXT,
                  classification TEXT, priority TEXT, risk_score INTEGER, risk_rationale TEXT,
                  exception_flags TEXT, status TEXT, ai_summary TEXT, ai_suggested_action TEXT,
                  ai_source TEXT, decision TEXT, decision_note TEXT, decided_by TEXT, decided_at TEXT
                );
                CREATE TABLE IF NOT EXISTS audit_events (
                  event_id TEXT PRIMARY KEY, request_id TEXT, created_at TEXT, actor_role TEXT,
                  actor_name TEXT, action TEXT, detail TEXT
                );
                """
            )
            if conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0] == 0:
                conn.executemany(
                    "INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?)",
                    ORDER_SEED,
                )
                conn.executemany(
                    "INSERT INTO return_policies VALUES (?,?,?,?,?,?,?)",
                    POLICY_SEED,
                )

    def get_order(self, order_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
            return _row_to_dict(row) if row else None

    def list_orders(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM orders ORDER BY order_id").fetchall()
            return [_row_to_dict(r) for r in rows]

    def get_policy(self, store_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM return_policies WHERE store_id = ?", (store_id,)).fetchone()
            return _row_to_dict(row) if row else None

    def list_policies(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM return_policies ORDER BY store_id").fetchall()
            return [_row_to_dict(r) for r in rows]

    def count_recent_returns(self, customer_id: str) -> int:
        cutoff = (AS_OF_DATE - timedelta(days=30)).isoformat()
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT COUNT(*) FROM return_requests
                WHERE customer_id = ?
                  AND status IN ('PENDING_APPROVAL','APPROVED','COMPLETED')
                  AND substr(created_at, 1, 10) >= ?
                """,
                (customer_id, cutoff),
            ).fetchone()
            return int(row[0] if row else 0)

    def insert_request(self, payload: Dict[str, Any]) -> None:
        cols = list(payload.keys())
        placeholders = ",".join("?" for _ in cols)
        with self._connect() as conn:
            conn.execute(
                f"INSERT INTO return_requests ({','.join(cols)}) VALUES ({placeholders})",
                [payload[c] for c in cols],
            )

    def update_request(self, request_id: str, fields: Dict[str, Any]) -> None:
        assignments = ", ".join(f"{k} = ?" for k in fields)
        values = list(fields.values()) + [request_id]
        with self._connect() as conn:
            conn.execute(f"UPDATE return_requests SET {assignments} WHERE request_id = ?", values)

    def get_request(self, request_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM return_requests WHERE request_id = ?", (request_id,)).fetchone()
            return _row_to_dict(row) if row else None

    def list_requests(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM return_requests ORDER BY created_at DESC").fetchall()
            return [_row_to_dict(r) for r in rows]

    def add_audit(self, request_id: str, actor_role: str, actor_name: str, action: str, detail: str) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO audit_events VALUES (?,?,?,?,?,?,?)",
                (str(uuid.uuid4()), request_id, _now(), actor_role, actor_name, action, detail),
            )

    def list_audit(self, request_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            if request_id:
                rows = conn.execute(
                    "SELECT * FROM audit_events WHERE request_id = ? ORDER BY created_at",
                    (request_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM audit_events ORDER BY created_at DESC").fetchall()
            return [_row_to_dict(r) for r in rows]


_INT_COLUMNS = {
    "return_window_days",
    "max_returns_30d",
    "risk_score",
    "n",
}
_FLOAT_COLUMNS = {"amount", "auto_review_amount_limit"}
_BOOL_COLUMNS = {"receipt_present", "receipt_required"}


def _coerce_value(column: str, value: Any) -> Any:
    if value is None or value == "":
        return None if column in _INT_COLUMNS or column in _FLOAT_COLUMNS or column in _BOOL_COLUMNS else value
    if column in _BOOL_COLUMNS:
        if isinstance(value, bool):
            return value
        return str(value).strip().lower() in {"1", "true", "t", "yes"}
    if column in _INT_COLUMNS:
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return value
    if column in _FLOAT_COLUMNS:
        try:
            return float(value)
        except (TypeError, ValueError):
            return value
    return value


def _param_type(value: Any) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, bool):
        return "BOOLEAN"
    if isinstance(value, int) and not isinstance(value, bool):
        return "INT"
    if isinstance(value, float):
        return "DOUBLE"
    return "STRING"


class DatabricksStore:
    def __init__(self) -> None:
        from databricks.sdk import WorkspaceClient

        self.catalog = UC_CATALOG
        self.schema = UC_SCHEMA
        self.table_prefix = UC_TABLE_PREFIX
        self._client = WorkspaceClient()
        self.warehouse_id = os.environ.get("DATABRICKS_WAREHOUSE_ID", "").strip()
        if not self.warehouse_id:
            raise RuntimeError("DATABRICKS_WAREHOUSE_ID is required for the Databricks store.")

    def _table(self, name: str) -> str:
        return f"{self.catalog}.{self.schema}.{self.table_prefix}{name}"

    def _parameters(self, params: Optional[Dict[str, Any]]):
        from databricks.sdk.service.sql import StatementParameterListItem

        items = []
        for name, value in (params or {}).items():
            item_type = _param_type(value)
            items.append(
                StatementParameterListItem(
                    name=name,
                    type=item_type,
                    value=None if value is None else str(value),
                )
            )
        return items

    def _run(self, statement: str, params: Optional[Dict[str, Any]] = None):
        import time

        from databricks.sdk.service.sql import StatementState

        response = self._client.statement_execution.execute_statement(
            warehouse_id=self.warehouse_id,
            statement=statement,
            parameters=self._parameters(params),
            wait_timeout="50s",
            row_limit=20000,
        )
        statement_id = response.statement_id
        while response.status and response.status.state in (StatementState.PENDING, StatementState.RUNNING):
            time.sleep(0.4)
            response = self._client.statement_execution.get_statement(statement_id)
        state = response.status.state if response.status else None
        if state != StatementState.SUCCEEDED:
            error = ""
            if response.status and response.status.error:
                error = response.status.error.message or str(response.status.error)
            raise RuntimeError(f"Databricks SQL failed ({state}): {error or statement}")
        return response

    def _query(self, statement: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        response = self._run(statement, params)
        if not response.manifest or not response.manifest.schema or not response.manifest.schema.columns:
            return []
        columns = [col.name for col in response.manifest.schema.columns]
        data = self._result_rows(response)
        rows = []
        for raw in data:
            row = {columns[i]: _coerce_value(columns[i], raw[i] if i < len(raw) else None) for i in range(len(columns))}
            rows.append(row)
        return rows

    def _result_rows(self, response) -> List[List[Any]]:
        data: List[List[Any]] = []
        result = response.result
        statement_id = response.statement_id
        while result:
            data.extend(result.data_array or [])
            next_index = result.next_chunk_index
            if next_index is None or not statement_id:
                break
            result = self._client.statement_execution.get_statement_result_chunk_n(statement_id, next_index)
        return data

    def _execute(self, statement: str, params: Optional[Dict[str, Any]] = None) -> None:
        self._run(statement, params)

    def get_order(self, order_id: str) -> Optional[Dict[str, Any]]:
        rows = self._query(
            f"SELECT * FROM {self._table('orders')} WHERE order_id = :order_id",
            {"order_id": order_id},
        )
        return rows[0] if rows else None

    def list_orders(self) -> List[Dict[str, Any]]:
        return self._query(f"SELECT * FROM {self._table('orders')} ORDER BY order_id")

    def get_policy(self, store_id: str) -> Optional[Dict[str, Any]]:
        rows = self._query(
            f"SELECT * FROM {self._table('return_policies')} WHERE store_id = :store_id",
            {"store_id": store_id},
        )
        return rows[0] if rows else None

    def list_policies(self) -> List[Dict[str, Any]]:
        return self._query(f"SELECT * FROM {self._table('return_policies')} ORDER BY store_id")

    def count_recent_returns(self, customer_id: str) -> int:
        cutoff = (AS_OF_DATE - timedelta(days=30)).isoformat()
        rows = self._query(
            f"""
            SELECT COUNT(*) AS n FROM {self._table('return_requests')}
            WHERE customer_id = :customer_id
              AND status IN ('PENDING_APPROVAL','APPROVED','COMPLETED')
              AND CAST(created_at AS DATE) >= CAST(:cutoff AS DATE)
            """,
            {"customer_id": customer_id, "cutoff": cutoff},
        )
        return int(rows[0]["n"] if rows else 0)

    def insert_request(self, payload: Dict[str, Any]) -> None:
        cols = list(payload.keys())
        placeholders = ",".join(f":{c}" for c in cols)
        self._execute(
            f"INSERT INTO {self._table('return_requests')} ({','.join(cols)}) VALUES ({placeholders})",
            payload,
        )

    def update_request(self, request_id: str, fields: Dict[str, Any]) -> None:
        assignments = ", ".join(f"{k} = :{k}" for k in fields)
        params = dict(fields)
        params["request_id"] = request_id
        self._execute(
            f"UPDATE {self._table('return_requests')} SET {assignments} WHERE request_id = :request_id",
            params,
        )

    def get_request(self, request_id: str) -> Optional[Dict[str, Any]]:
        rows = self._query(
            f"SELECT * FROM {self._table('return_requests')} WHERE request_id = :request_id",
            {"request_id": request_id},
        )
        return rows[0] if rows else None

    def list_requests(self) -> List[Dict[str, Any]]:
        return self._query(f"SELECT * FROM {self._table('return_requests')} ORDER BY created_at DESC")

    def add_audit(self, request_id: str, actor_role: str, actor_name: str, action: str, detail: str) -> None:
        self._execute(
            f"""
            INSERT INTO {self._table('audit_events')}
            (event_id, request_id, created_at, actor_role, actor_name, action, detail)
            VALUES (:event_id, :request_id, :created_at, :actor_role, :actor_name, :action, :detail)
            """,
            {
                "event_id": str(uuid.uuid4()),
                "request_id": request_id,
                "created_at": _now(),
                "actor_role": actor_role,
                "actor_name": actor_name,
                "action": action,
                "detail": detail,
            },
        )

    def list_audit(self, request_id: Optional[str] = None) -> List[Dict[str, Any]]:
        if request_id:
            return self._query(
                f"SELECT * FROM {self._table('audit_events')} WHERE request_id = :request_id ORDER BY created_at",
                {"request_id": request_id},
            )
        return self._query(f"SELECT * FROM {self._table('audit_events')} ORDER BY created_at DESC")


def get_store():
    if STORE_BACKEND == "databricks":
        return DatabricksStore()
    return SqliteStore()


def flags_to_text(flags: List[str]) -> str:
    return ",".join(flags or [])


def flags_from_text(value: Any) -> List[str]:
    if not value:
        return []
    if isinstance(value, list):
        return value
    text = str(value).strip()
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            return list(parsed)
        except json.JSONDecodeError:
            pass
    return [part for part in text.split(",") if part]
