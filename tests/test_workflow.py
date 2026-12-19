from __future__ import annotations

import os
import tempfile
import unittest

from returns_desk.extract import extract_fields
from returns_desk.rbac import AccessDenied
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


class WorkflowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp.close()
        self.store = SqliteStore(self.tmp.name)
        self.service = WorkflowService(self.store)

    def tearDown(self) -> None:
        os.unlink(self.tmp.name)

    def test_extract_happy_path(self) -> None:
        fields = extract_fields(HAPPY)
        self.assertEqual(fields["order_id"], "ORD-1001")
        self.assertEqual(fields["sku"], "SKU-TEE-01")
        self.assertEqual(fields["amount"], 49.00)
        self.assertEqual(fields["purchase_date"], "2026-12-10")
        self.assertEqual(fields["missing_fields"], [])

    def test_happy_path_requires_approval(self) -> None:
        case = self.service.submit("customer_service", HAPPY)
        self.assertEqual(case["status"], "PENDING_APPROVAL")
        self.assertEqual(case["classification"], "STANDARD_RETURN")
        self.assertTrue(case["ai_summary"])
        decided = self.service.decide("store_manager", case["request_id"], "APPROVED", "Within policy")
        self.assertEqual(decided["status"], "COMPLETED")
        actions = [e["action"] for e in decided["audit"]]
        self.assertIn("SUBMIT", actions)
        self.assertIn("AI_SUGGEST", actions)
        self.assertIn("APPROVED", actions)

    def test_exception_reject_path(self) -> None:
        case = self.service.submit("customer_service", EXCEPTION)
        self.assertEqual(case["classification"], "EXCEPTION_RETURN")
        self.assertIn("OUTSIDE_WINDOW", case["exception_flags"])
        self.assertIn("AMOUNT_ABOVE_LIMIT", case["exception_flags"])
        decided = self.service.decide("store_manager", case["request_id"], "REJECTED", "Outside policy")
        self.assertEqual(decided["status"], "REJECTED")

    def test_unsupported_and_invalid(self) -> None:
        unsupported = self.service.submit("customer_service", UNSUPPORTED)
        self.assertEqual(unsupported["status"], "UNSUPPORTED")
        invalid = self.service.submit("customer_service", INVALID)
        self.assertEqual(invalid["status"], "NEEDS_INFO")

    def test_requester_cannot_approve(self) -> None:
        case = self.service.submit("customer_service", HAPPY)
        with self.assertRaises(AccessDenied):
            self.service.decide("customer_service", case["request_id"], "APPROVED", "nope")

    def test_associate_cannot_see_other_users_case(self) -> None:
        case = self.service.submit("customer_service", HAPPY)
        with self.assertRaises(AccessDenied):
            self.service.get_case("store_associate", case["request_id"])

    def test_ops_dashboard(self) -> None:
        case = self.service.submit("customer_service", HAPPY)
        self.service.decide("store_manager", case["request_id"], "APPROVED", "Within policy")
        metrics = self.service.dashboard("ops_manager")
        self.assertGreaterEqual(metrics["total"], 1)
        self.assertIn("pending_approval", metrics)
        self.assertEqual(metrics["bottleneck_status"], "CLEAR")

    def test_unknown_gibberish_is_unsupported(self) -> None:
        result = self.service.submit("customer_service", "Please book a conference room for Friday afternoon.")
        self.assertEqual(result["status"], "UNSUPPORTED")

    def test_rejected_returns_do_not_trigger_repeat_returner(self) -> None:
        c1 = self.service.submit("customer_service", HAPPY)
        self.service.decide("store_manager", c1["request_id"], "REJECTED", "Test reject 1")
        c2 = self.service.submit("customer_service", HAPPY)
        self.service.decide("store_manager", c2["request_id"], "REJECTED", "Test reject 2")
        c3 = self.service.submit("customer_service", HAPPY)
        self.assertNotIn("REPEAT_RETURNER", c3["exception_flags"])

    def test_store_manager_dashboard_scoped(self) -> None:
        self.service.submit("customer_service", HAPPY)
        metrics = self.service.dashboard("store_manager")
        self.assertEqual(metrics["bottleneck_status"], "PENDING_APPROVAL")
        self.assertTrue(all(r["store_id"] == "S01" for r in metrics["rows"]))

    def test_risk_factors_present(self) -> None:
        case = self.service.submit("customer_service", EXCEPTION)
        self.assertTrue(isinstance(case.get("risk_factors"), list))
        self.assertGreater(len(case["risk_factors"]), 0)
        fetched = self.service.get_case("ops_manager", case["request_id"])
        self.assertGreater(len(fetched["risk_factors"]), 0)


if __name__ == "__main__":
    unittest.main()
