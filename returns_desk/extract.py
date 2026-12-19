from __future__ import annotations

import re
from datetime import date, datetime
from typing import Any, Dict, Optional

ORDER_RE = re.compile(r"\b(ORD-\d{4})\b", re.IGNORECASE)
SKU_RE = re.compile(r"\b(SKU-[A-Z0-9-]+)\b", re.IGNORECASE)
AMOUNT_RE = re.compile(r"(?:amount|refund|total)?\s*(?:rs\.?|inr|\$)?\s*(\d+(?:\.\d{1,2})?)", re.IGNORECASE)
DATE_RE = re.compile(r"\b(20\d{2}-\d{2}-\d{2})\b")
REASON_RE = re.compile(r"reason\s*[:\-]\s*(.+)$", re.IGNORECASE | re.MULTILINE)

UNSUPPORTED_HINTS = (
    "payroll",
    "overtime",
    "hire employee",
    "bank details",
    "salary",
    "password reset",
)
RETURN_HINTS = ("return", "refund", "exchange", "replace")


def _parse_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        return None


def detect_intent(text: str) -> str:
    lowered = (text or "").lower()
    if any(hint in lowered for hint in UNSUPPORTED_HINTS):
        return "UNSUPPORTED"
    if any(hint in lowered for hint in RETURN_HINTS):
        return "RETURN"
    return "UNKNOWN"


def extract_fields(text: str) -> Dict[str, Any]:
    raw = text or ""
    order_match = ORDER_RE.search(raw)
    sku_match = SKU_RE.search(raw)
    date_match = DATE_RE.search(raw)
    reason_match = REASON_RE.search(raw)

    amount = None
    labeled = re.search(
        r"(?:amount|refund|total|price)\s*[:\-]?\s*(?:rs\.?|inr|\$)?\s*(\d+(?:\.\d{1,2})?)",
        raw,
        re.IGNORECASE,
    )
    if labeled:
        amount = float(labeled.group(1))
    else:
        scrubbed = ORDER_RE.sub(" ", raw)
        scrubbed = SKU_RE.sub(" ", scrubbed)
        scrubbed = DATE_RE.sub(" ", scrubbed)
        amounts = [float(m.group(1)) for m in AMOUNT_RE.finditer(scrubbed)]
        if amounts:
            amount = amounts[-1]

    reason = reason_match.group(1).strip() if reason_match else None
    if not reason:
        for token in ("size", "damaged", "defective", "changed mind", "wrong item"):
            if token in raw.lower():
                reason = token
                break

    missing = []
    order_id = order_match.group(1).upper() if order_match else None
    sku = sku_match.group(1).upper() if sku_match else None
    purchase_date = _parse_date(date_match.group(1) if date_match else None)
    if not order_id:
        missing.append("order_id")
    if not sku:
        missing.append("sku")
    if amount is None:
        missing.append("amount")
    if not purchase_date:
        missing.append("purchase_date")
    if not reason:
        missing.append("reason")

    receipt_mentioned = "receipt" in raw.lower()
    receipt_missing_claim = any(
        phrase in raw.lower()
        for phrase in ("no receipt", "receipt missing", "without receipt", "lost receipt")
    )

    return {
        "intent": detect_intent(raw),
        "order_id": order_id,
        "sku": sku,
        "amount": amount,
        "purchase_date": purchase_date.isoformat() if purchase_date else None,
        "reason": reason,
        "receipt_mentioned": receipt_mentioned,
        "receipt_missing_claim": receipt_missing_claim,
        "missing_fields": missing,
        "extraction_notes": (
            "Extracted order, SKU, amount, date and reason from request text."
            if not missing
            else "Missing fields: " + ", ".join(missing)
        ),
    }
