#!/usr/bin/env python3
"""Load at least 500 synthetic rows into each hackathon returns table.

Keeps the original demo orders ORD-1001..ORD-1007 and store policies S01/S02.
Does not delete live cases. Safe to re-run: existing demo IDs are skipped.
"""

from __future__ import annotations

import argparse
import os
import time
from datetime import date, datetime, timedelta
from typing import Any, Iterable, List, Sequence

from databricks.sdk import WorkspaceClient
from databricks.sdk.service.sql import StatementState

CATALOG = "diggibyte_ai_day_hackathon"
SCHEMA = "default"
PREFIX = "vk_returns_"
WAREHOUSE_ID = os.getenv("DATABRICKS_WAREHOUSE_ID", "7b84511dd66fde28")
TARGET = 520
AS_OF = date(2026, 12, 19)

PRODUCTS = [
    ("SKU-TEE-01", "Cotton Tee", 49.00),
    ("SKU-JKT-09", "Winter Jacket", 249.00),
    ("SKU-SHOE-04", "Running Shoes", 89.00),
    ("SKU-BAG-02", "Tote Bag", 35.00),
    ("SKU-WATCH-11", "Analog Watch", 129.00),
    ("SKU-HAT-07", "Wool Hat", 29.00),
    ("SKU-JEAN-03", "Denim Jeans", 79.00),
    ("SKU-HOOD-05", "Fleece Hoodie", 69.00),
    ("SKU-SOCK-08", "Crew Socks", 12.00),
    ("SKU-BELT-06", "Leather Belt", 42.00),
    ("SKU-SCARF-12", "Wool Scarf", 38.00),
    ("SKU-BOOT-14", "Ankle Boots", 159.00),
]
FIRST_NAMES = [
    "Asha", "Rohan", "Meera", "Kabir", "Nisha", "Priya", "Arjun", "Leela",
    "Farhan", "Isha", "Vikram", "Ananya", "Dev", "Sara", "Neel", "Pooja",
    "Rahul", "Kiran", "Tara", "Imran", "Diya", "Aman", "Ritu", "Sameer",
]
LAST_NAMES = [
    "Patel", "Mehta", "Shah", "Rao", "Iyer", "Nair", "Das", "Krishnan",
    "Ali", "Kapoor", "Singh", "Reddy", "Joshi", "Khan", "Bose", "Gupta",
]
REASONS = [
    "Size too small",
    "Changed mind",
    "Defective clasp",
    "Colour mismatch",
    "Arrived late",
    "Fabric issue",
    "Wrong item received",
]
REQUESTERS = [
    ("customer_service", "Priya Nair"),
    ("store_associate", "Arjun Das"),
]


def table(name: str) -> str:
    return f"{CATALOG}.{SCHEMA}.{PREFIX}{name}"


def sql_str(value: Any) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(value)
    text = str(value).replace("'", "''")
    return f"'{text}'"


def sql_date(value: date) -> str:
    return f"DATE'{value.isoformat()}'"


def sql_ts(value: datetime) -> str:
    return f"TIMESTAMP'{value.strftime('%Y-%m-%d %H:%M:%S')}'"


class SqlRunner:
    def __init__(self, profile: str) -> None:
        self.client = WorkspaceClient(profile=profile)

    def run(self, statement: str):
        response = self.client.statement_execution.execute_statement(
            warehouse_id=WAREHOUSE_ID,
            statement=statement,
            wait_timeout="50s",
            row_limit=20000,
        )
        statement_id = response.statement_id
        while response.status and response.status.state in (StatementState.PENDING, StatementState.RUNNING):
            time.sleep(0.4)
            response = self.client.statement_execution.get_statement(statement_id)
        state = response.status.state if response.status else None
        if state != StatementState.SUCCEEDED:
            error = ""
            if response.status and response.status.error:
                error = response.status.error.message or str(response.status.error)
            raise RuntimeError(f"SQL failed ({state}): {error or statement[:240]}")
        return response

    def query(self, statement: str) -> List[List[Any]]:
        response = self.run(statement)
        rows: List[List[Any]] = []
        result = response.result
        while result:
            rows.extend(result.data_array or [])
            if result.next_chunk_index is None or not response.statement_id:
                break
            result = self.client.statement_execution.get_statement_result_chunk_n(
                response.statement_id, result.next_chunk_index
            )
        return rows

    def count(self, name: str) -> int:
        rows = self.query(f"SELECT COUNT(*) FROM {table(name)}")
        return int(rows[0][0]) if rows else 0

    def existing_ids(self, name: str, column: str) -> set:
        rows = self.query(f"SELECT {column} FROM {table(name)}")
        return {row[0] for row in rows if row and row[0] is not None}


def chunks(rows: Sequence[str], size: int = 40) -> Iterable[Sequence[str]]:
    for index in range(0, len(rows), size):
        yield rows[index : index + size]


def insert_values(runner: SqlRunner, name: str, value_rows: List[str]) -> int:
    inserted = 0
    for batch in chunks(value_rows):
        runner.run(f"INSERT INTO {table(name)} VALUES {', '.join(batch)}")
        inserted += len(batch)
    return inserted


def store_id_for(index: int) -> str:
    # Concentrate volume in the first stores so the dashboard still has a story.
    if index % 10 < 4:
        return "S01"
    if index % 10 < 6:
        return "S02"
    store_num = 3 + (index % 22)
    return f"S{store_num:02d}"


def policy_rows(existing: set) -> List[str]:
    rows = []
    for store_num in range(1, TARGET + 1):
        store_id = f"S{store_num:02d}"
        policy_id = f"POL-{store_id}"
        if policy_id in existing:
            continue
        if store_id == "S01":
            window, limit, note = 30, 150.00, "Standard apparel returns within 30 days. Amounts above 150 need manager review."
        elif store_id == "S02":
            window, limit, note = 14, 100.00, "Express store returns within 14 days. Amounts above 100 need manager review."
        elif store_num % 5 == 0:
            window, limit, note = 21, 120.00, "Outlet returns within 21 days. Amounts above 120 need manager review."
        else:
            window, limit, note = 30, 150.00, "Standard returns within 30 days. Amounts above 150 need manager review."
        rows.append(
            "("
            + ", ".join(
                [
                    sql_str(policy_id),
                    sql_str(store_id),
                    str(window),
                    str(limit),
                    "2",
                    "true",
                    sql_str(note),
                ]
            )
            + ")"
        )
    return rows


def order_rows(existing: set) -> List[str]:
    rows = []
    needed = max(0, TARGET - len(existing))
    created = 0
    serial = 2001
    while created < needed:
        order_id = f"ORD-{serial}"
        serial += 1
        if order_id in existing:
            continue
        product = PRODUCTS[created % len(PRODUCTS)]
        store_id = store_id_for(created)
        customer_num = 100 + (created % 180)
        customer_id = f"CUS-{customer_num:03d}"
        customer_name = f"{FIRST_NAMES[created % len(FIRST_NAMES)]} {LAST_NAMES[(created * 3) % len(LAST_NAMES)]}"
        amount = round(product[2] * (0.9 + (created % 5) * 0.05), 2)
        purchase = AS_OF - timedelta(days=(created * 3) % 55)
        receipt = created % 9 != 0
        payment = "UPI" if created % 3 == 0 else "CARD"
        rows.append(
            "("
            + ", ".join(
                [
                    sql_str(order_id),
                    sql_str(store_id),
                    sql_str(customer_id),
                    sql_str(customer_name),
                    sql_str(product[0]),
                    sql_str(product[1]),
                    str(amount),
                    sql_date(purchase),
                    sql_str(receipt),
                    sql_str(payment),
                ]
            )
            + ")"
        )
        created += 1
    return rows


def request_status(index: int) -> str:
    bucket = index % 20
    if bucket < 7:
        return "COMPLETED"
    if bucket < 10:
        return "REJECTED"
    if bucket < 14:
        return "PENDING_APPROVAL"
    if bucket < 17:
        return "NEEDS_INFO"
    if bucket < 18:
        return "UNSUPPORTED"
    return "APPROVED"


def request_and_audit_rows(existing_requests: set, existing_orders: List[dict]) -> tuple[List[str], List[str]]:
    request_rows: List[str] = []
    audit_rows: List[str] = []
    usable_orders = [row for row in existing_orders if str(row["order_id"]).startswith("ORD-2")]
    if not usable_orders:
        usable_orders = existing_orders
    needed = TARGET
    created = 0
    serial = 1
    while created < needed:
        request_id = f"RET-D{serial:04d}"
        serial += 1
        if request_id in existing_requests:
            created += 1
            continue
        order = usable_orders[created % len(usable_orders)]
        status = request_status(created)
        created_at = datetime(2026, 11, 20, 9, 0, 0) + timedelta(hours=created * 2)
        updated_at = created_at + timedelta(hours=4 + (created % 18))
        role, requester = REQUESTERS[created % len(REQUESTERS)]
        reason = REASONS[created % len(REASONS)]
        amount = float(order["amount"])
        flags = []
        classification = "STANDARD_RETURN"
        priority = "P3"
        risk = 18 + (created % 12)
        decision = None
        decision_note = None
        decided_by = None
        decided_at = None
        suggested = "CONFIRM_STANDARD_RETURN"
        if status == "UNSUPPORTED":
            classification = "UNSUPPORTED"
            flags = ["UNSUPPORTED_REQUEST"]
            risk = 0
            suggested = "DECLINE_UNSUPPORTED"
            raw_text = "Please update payroll bank details for employee E-441."
            order_id = None
            sku = None
            amount_sql = "NULL"
            purchase_sql = "NULL"
            customer_id = None
            store_id = order["store_id"]
        elif status == "NEEDS_INFO":
            classification = "EXCEPTION_RETURN"
            flags = ["MISSING_FIELDS"]
            priority = "P2"
            risk = 42
            suggested = "REQUEST_MORE_INFO"
            raw_text = "I want to return a jacket I bought last month. It does not fit."
            order_id = None
            sku = None
            amount_sql = "NULL"
            purchase_sql = "NULL"
            customer_id = None
            store_id = order["store_id"]
        else:
            order_id = order["order_id"]
            sku = order["sku"]
            amount_sql = str(amount)
            purchase_sql = sql_date(date.fromisoformat(str(order["purchase_date"])[:10]))
            customer_id = order["customer_id"]
            store_id = order["store_id"]
            raw_text = (
                f"Please process a return for order {order_id}. SKU {sku}, amount {amount:.2f}, "
                f"purchased on {str(order['purchase_date'])[:10]}. Reason: {reason}."
            )
            age = (AS_OF - date.fromisoformat(str(order["purchase_date"])[:10])).days
            limit = 100.00 if store_id == "S02" else 150.00
            window = 14 if store_id == "S02" else 30
            if age > window:
                flags.append("OUTSIDE_WINDOW")
            if amount > limit:
                flags.append("AMOUNT_ABOVE_LIMIT")
            if not order["receipt_present"]:
                flags.append("MISSING_RECEIPT")
            if flags:
                classification = "EXCEPTION_RETURN"
                priority = "P1" if "AMOUNT_ABOVE_LIMIT" in flags else "P2"
                risk = min(95, 40 + 12 * len(flags) + (created % 8))
                suggested = "ROUTE_TO_MANAGER"
        if status in {"COMPLETED", "APPROVED"}:
            decision = "APPROVED"
            decision_note = "Reviewed against store policy."
            decided_by = "Leela Krishnan"
            decided_at = updated_at
        elif status == "REJECTED":
            decision = "REJECTED"
            decision_note = "Outside policy or exception not accepted."
            decided_by = "Leela Krishnan"
            decided_at = updated_at
        request_rows.append(
            "("
            + ", ".join(
                [
                    sql_str(request_id),
                    sql_ts(created_at),
                    sql_ts(updated_at),
                    sql_str(role),
                    sql_str(requester),
                    sql_str(store_id),
                    sql_str(raw_text),
                    sql_str(order_id),
                    sql_str(sku),
                    amount_sql,
                    purchase_sql,
                    sql_str(reason if status not in {"UNSUPPORTED", "NEEDS_INFO"} else None),
                    sql_str(customer_id),
                    sql_str("Synthetic demo case"),
                    sql_str(classification),
                    sql_str(priority),
                    str(risk),
                    sql_str("Seeded demo risk from policy checks"),
                    sql_str(",".join(flags)),
                    sql_str(status),
                    sql_str("Advisory demo summary. Manager decision is still required."),
                    sql_str(suggested),
                    sql_str("seed"),
                    sql_str(decision),
                    sql_str(decision_note),
                    sql_str(decided_by),
                    sql_ts(decided_at) if decided_at else "NULL",
                ]
            )
            + ")"
        )
        events = [
            ("SUBMIT", role, requester, "Synthetic demo request submitted"),
            ("EXTRACT", "system", "workflow", "Fields extracted from request text"),
            ("CLASSIFY", "system", "workflow", f"{classification} {priority} risk {risk}"),
            ("AI_SUGGEST", "system", "advisor", suggested),
            ("STATUS", "system", "workflow", status),
        ]
        if decision == "APPROVED":
            events.append(("APPROVED", "store_manager", "Leela Krishnan", decision_note or "Approved"))
        elif decision == "REJECTED":
            events.append(("REJECTED", "store_manager", "Leela Krishnan", decision_note or "Rejected"))
        for offset, (action, actor_role, actor_name, detail) in enumerate(events):
            event_id = f"AUD-D{serial - 1:04d}-{offset + 1}"
            audit_rows.append(
                "("
                + ", ".join(
                    [
                        sql_str(event_id),
                        sql_str(request_id),
                        sql_ts(created_at + timedelta(minutes=offset * 7)),
                        sql_str(actor_role),
                        sql_str(actor_name),
                        sql_str(action),
                        sql_str(detail),
                    ]
                )
                + ")"
            )
        created += 1
    return request_rows, audit_rows


def fetch_orders(runner: SqlRunner) -> List[dict]:
    rows = runner.query(
        f"SELECT order_id, store_id, customer_id, sku, amount, purchase_date, receipt_present FROM {table('orders')} ORDER BY order_id"
    )
    orders = []
    for row in rows:
        orders.append(
            {
                "order_id": row[0],
                "store_id": row[1],
                "customer_id": row[2],
                "sku": row[3],
                "amount": float(row[4]),
                "purchase_date": row[5],
                "receipt_present": str(row[6]).lower() in {"true", "1"},
            }
        )
    return orders


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default=os.getenv("DATABRICKS_CONFIG_PROFILE", "diggibyte-hackathon"))
    args = parser.parse_args()
    runner = SqlRunner(args.profile)

    print("before", {name: runner.count(name) for name in ("orders", "return_policies", "return_requests", "audit_events")})

    policy_existing = runner.existing_ids("return_policies", "policy_id")
    inserted_policies = insert_values(runner, "return_policies", policy_rows(policy_existing))
    print("inserted policies", inserted_policies)

    order_existing = runner.existing_ids("orders", "order_id")
    inserted_orders = insert_values(runner, "orders", order_rows(order_existing))
    print("inserted orders", inserted_orders)

    orders = fetch_orders(runner)
    request_existing = runner.existing_ids("return_requests", "request_id")
    request_rows, audit_rows = request_and_audit_rows(request_existing, orders)
    inserted_requests = insert_values(runner, "return_requests", request_rows)
    print("inserted requests", inserted_requests)

    audit_existing = runner.existing_ids("audit_events", "event_id")
    filtered_audit = []
    for row in audit_rows:
        event_id = row.split("'", 2)[1]
        if event_id not in audit_existing:
            filtered_audit.append(row)
    inserted_audit = insert_values(runner, "audit_events", filtered_audit)
    print("inserted audit", inserted_audit)

    after = {name: runner.count(name) for name in ("orders", "return_policies", "return_requests", "audit_events")}
    print("after", after)
    missing = [name for name, count in after.items() if count < 500]
    if missing:
        raise SystemExit(f"Tables still below 500 rows: {missing}")
    original = runner.query(
        f"SELECT order_id FROM {table('orders')} WHERE order_id IN ('ORD-1001','ORD-1002','ORD-1007') ORDER BY order_id"
    )
    print("kept demo orders", [row[0] for row in original])


if __name__ == "__main__":
    main()
