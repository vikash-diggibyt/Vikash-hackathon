from __future__ import annotations

from datetime import date, datetime
from typing import Any, Dict, List, Optional

from returns_desk.config import AS_OF_DATE


def _as_date(value: Any) -> Optional[date]:
    if value is None or value == "":
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    text = str(value)[:10]
    try:
        return datetime.strptime(text, "%Y-%m-%d").date()
    except ValueError:
        return None


def score_request(
    extracted: Dict[str, Any],
    order: Optional[Dict[str, Any]],
    policy: Optional[Dict[str, Any]],
    prior_return_count: int,
) -> Dict[str, Any]:
    flags: List[str] = []
    reasons: List[str] = []
    factors: List[Dict[str, Any]] = []
    score = 10

    intent = extracted.get("intent")
    if intent == "UNSUPPORTED" or (
        intent == "UNKNOWN" and not extracted.get("order_id") and not extracted.get("sku")
    ):
        return {
            "classification": "UNSUPPORTED",
            "priority": "P3",
            "risk_score": 0,
            "exception_flags": ["UNSUPPORTED_REQUEST"],
            "risk_rationale": "Request is not a return or refund and is rejected by policy.",
            "risk_factors": [
                {
                    "signal": "Intent check",
                    "status": "fail",
                    "delta": 0,
                    "detail": "Not a return, refund, or exchange request.",
                }
            ],
            "status": "UNSUPPORTED",
        }

    missing = extracted.get("missing_fields") or []
    if missing or not order or not policy:
        if missing:
            flags.append("MISSING_FIELDS")
            msg = "required fields missing: " + ", ".join(missing)
            reasons.append(msg)
            factors.append({"signal": "Required fields", "status": "fail", "delta": 25, "detail": msg})
            score += 25
        else:
            factors.append({"signal": "Required fields", "status": "ok", "delta": 0, "detail": "All required fields extracted"})
        if extracted.get("order_id") and not order:
            flags.append("ORDER_NOT_FOUND")
            msg = "order was not found in the approved reference data"
            reasons.append(msg)
            factors.append({"signal": "Order lookup", "status": "fail", "delta": 30, "detail": msg})
            score += 30
        if not policy and order:
            msg = "store return policy not found"
            reasons.append(msg)
            factors.append({"signal": "Store policy", "status": "warn", "delta": 10, "detail": msg})
            score += 10
        return {
            "classification": "EXCEPTION_RETURN",
            "priority": "P2",
            "risk_score": min(score, 100),
            "exception_flags": flags,
            "risk_rationale": "Needs more information because " + "; ".join(reasons) + ".",
            "risk_factors": factors,
            "status": "NEEDS_INFO",
        }

    purchase_date = _as_date(extracted.get("purchase_date") or order.get("purchase_date"))
    amount = float(extracted.get("amount") or order.get("amount") or 0)
    window = int(policy.get("return_window_days") or 30)
    limit = float(policy.get("auto_review_amount_limit") or 150)
    max_returns = int(policy.get("max_returns_30d") or 2)
    receipt_required = bool(policy.get("receipt_required"))
    receipt_present = bool(order.get("receipt_present")) and not extracted.get("receipt_missing_claim")

    factors.append({"signal": "Base baseline", "status": "ok", "delta": 10, "detail": "Standard return review baseline"})

    if purchase_date:
        age_days = (AS_OF_DATE - purchase_date).days
        if age_days > window:
            flags.append("OUTSIDE_WINDOW")
            msg = f"purchase is {age_days} days ago, beyond the {window}-day window"
            reasons.append(msg)
            factors.append({"signal": "Return window", "status": "fail", "delta": 30, "detail": msg})
            score += 30
        elif age_days > int(window * 0.7):
            msg = f"purchase is {age_days} days ago, near the {window}-day window"
            reasons.append(msg)
            factors.append({"signal": "Return window", "status": "warn", "delta": 10, "detail": msg})
            score += 10
        else:
            factors.append({"signal": "Return window", "status": "ok", "delta": 0, "detail": f"{age_days} days old (limit {window} days)"})
    else:
        flags.append("MISSING_FIELDS")
        reasons.append("purchase date unavailable")
        factors.append({"signal": "Return window", "status": "fail", "delta": 15, "detail": "Purchase date unavailable"})
        score += 15

    if amount > limit:
        flags.append("AMOUNT_ABOVE_LIMIT")
        msg = f"amount {amount:.2f} exceeds auto-review limit {limit:.2f}"
        reasons.append(msg)
        factors.append({"signal": "Amount threshold", "status": "fail", "delta": 25, "detail": msg})
        score += 25
    else:
        factors.append({"signal": "Amount threshold", "status": "ok", "delta": 0, "detail": f"{amount:.2f} within {limit:.2f} limit"})

    if extracted.get("sku") and order.get("sku") and extracted["sku"] != order["sku"]:
        flags.append("SKU_MISMATCH")
        msg = f"requested SKU {extracted['sku']} does not match order SKU {order['sku']}"
        reasons.append(msg)
        factors.append({"signal": "SKU match", "status": "fail", "delta": 25, "detail": msg})
        score += 25
    else:
        factors.append({"signal": "SKU match", "status": "ok", "delta": 0, "detail": f"Matches {order.get('sku')}"})

    extracted_amount = extracted.get("amount")
    if extracted_amount is not None and abs(float(extracted_amount) - float(order.get("amount") or 0)) > 0.01:
        flags.append("AMOUNT_MISMATCH")
        msg = "requested amount does not match the order amount"
        reasons.append(msg)
        factors.append({"signal": "Amount match", "status": "warn", "delta": 15, "detail": f"Requested {float(extracted_amount):.2f} vs order {float(order.get('amount') or 0):.2f}"})
        score += 15
    else:
        factors.append({"signal": "Amount match", "status": "ok", "delta": 0, "detail": "Matches reference order amount"})

    if receipt_required and not receipt_present:
        flags.append("MISSING_RECEIPT")
        msg = "receipt is required and was not confirmed"
        reasons.append(msg)
        factors.append({"signal": "Receipt check", "status": "fail", "delta": 20, "detail": msg})
        score += 20
    else:
        factors.append({"signal": "Receipt check", "status": "ok", "delta": 0, "detail": "Receipt verified" if receipt_present else "Receipt not required"})

    if prior_return_count >= max_returns:
        flags.append("REPEAT_RETURNER")
        msg = f"customer already has {prior_return_count} returns in the recent 30-day window"
        reasons.append(msg)
        factors.append({"signal": "30-day frequency", "status": "warn", "delta": 20, "detail": msg})
        score += 20
    else:
        factors.append({"signal": "30-day frequency", "status": "ok", "delta": 0, "detail": f"{prior_return_count} prior return(s) in 30 days (limit {max_returns})"})

    score = max(0, min(score, 100))
    if flags:
        classification = "EXCEPTION_RETURN"
        priority = "P1" if score >= 70 else "P2"
    else:
        classification = "STANDARD_RETURN"
        priority = "P3"
        reasons.append("request is inside policy window, amount limit, receipt and return-count rules")

    rationale = f"Risk {score} because " + "; ".join(reasons) + "."
    return {
        "classification": classification,
        "priority": priority,
        "risk_score": score,
        "exception_flags": flags,
        "risk_rationale": rationale,
        "risk_factors": factors,
        "status": "PENDING_APPROVAL",
    }
