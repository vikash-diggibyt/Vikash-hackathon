from __future__ import annotations

import json
import os
import tempfile

from returns_desk.store import SqliteStore
from returns_desk.workflow import WorkflowService

HAPPY = (
    "Please process a return for order ORD-1001. SKU SKU-TEE-01, amount 49.00, "
    "purchased on 2026-12-10. Reason: size too small. Receipt attached."
)
EXCEPTION = (
    "Customer wants a refund for ORD-1002, SKU SKU-JKT-09, amount 249.00, "
    "purchase date 2026-11-01. Reason: changed mind."
)
UNSUPPORTED = "Please change payroll bank details for employee E-441 and approve overtime."
INVALID = "I want to return a jacket I bought last month. It does not fit."


def main() -> None:
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp.close()
    service = WorkflowService(SqliteStore(tmp.name))
    happy = service.submit("customer_service", HAPPY)
    approved = service.decide("store_manager", happy["request_id"], "APPROVED", "Within policy")
    exception = service.submit("customer_service", EXCEPTION)
    rejected = service.decide("store_manager", exception["request_id"], "REJECTED", "Outside policy")
    unsupported = service.submit("customer_service", UNSUPPORTED)
    invalid = service.submit("customer_service", INVALID)
    dashboard = service.dashboard("ops_manager")
    evidence = {
        "happy_path": {
            "request_id": approved["request_id"],
            "status": approved["status"],
            "classification": approved["classification"],
            "risk_score": approved["risk_score"],
            "audit_actions": [e["action"] for e in approved["audit"]],
        },
        "exception_reject": {
            "request_id": rejected["request_id"],
            "status": rejected["status"],
            "flags": rejected["exception_flags"],
        },
        "unsupported": {"status": unsupported["status"]},
        "invalid": {"status": invalid["status"]},
        "dashboard": {
            "total": dashboard["total"],
            "pending_approval": dashboard["pending_approval"],
            "exception_rate": dashboard["exception_rate"],
            "bottleneck_status": dashboard["bottleneck_status"],
        },
    }
    os.makedirs("evidence", exist_ok=True)
    path = os.path.join("evidence", "workflow_evidence.json")
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(evidence, handle, indent=2)
    print(json.dumps(evidence, indent=2))
    os.unlink(tmp.name)


if __name__ == "__main__":
    main()
