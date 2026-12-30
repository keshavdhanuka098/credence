import math
from .engines import assess, category

LABELS = {"coverage": "Repayment coverage", "margin": "Operating margin", "receivableDays": "Receivable days", "burden": "Repayment to revenue", "volatility": "Cashflow volatility", "verification": "Evidence verification", "anomalies": "Open anomaly flags"}
SOURCES = {"coverage": ["BNK", "TAX"], "margin": ["TAX", "BNK"], "receivableDays": ["INV", "PAY"], "burden": ["BNK"], "volatility": ["BNK", "PAY"], "verification": ["INV", "PAY"], "anomalies": ["INV"]}

def text(key, v):
    if key == "coverage":
        return f"{v:.2f}×"
    if key in ("margin", "burden", "verification"):
        return f"{math.floor(v * 100 + 0.5)}%"
    if key == "receivableDays":
        return f"{math.floor(v + 0.5)} days"
    return f"{v:g}%" if key == "volatility" else f"{v:g}"

def assessment_view(b, low, high):
    a = assess(b)
    spread = 0.18 + 0.14 * len(b["missing"]) + 0.9 * (1 - b["verification"])
    quality = [("Completeness", 1 - len(b["missing"]) * 0.14, 0), ("Verification", b["verification"], 0), ("Consistency", 1 - b["anomalies"] * 0.09, 0), ("History depth", b["years"] / 8, 0.2)]
    return {
        "score": a["score"], "baseScore": 650, "scoreLow": math.floor(a["score"] - spread * 70 + 0.5), "scoreHigh": math.floor(a["score"] + spread * 70 + 0.5),
        "band": category(a["score"], low, high),
        "contributions": [{"key": c["key"], "label": LABELS[c["key"]], "value": text(c["key"], c["value"]), "points": c["points"], "evidence": [f"{p}-{b['id']}" for p in SOURCES[c["key"]]]} for c in a["contributions"]],
        "quality": [{"label": n, "value": min(1, max(floor, v))} for n, v, floor in quality],
    }

def liquidity(b):
    f, balance, out = b["financials"], b["cash"], []
    pool = f["receivables"]
    for i in range(12):
        collected = pool * 0.2
        pool -= collected
        balance += f["revenue"] - f["expenses"] - f["repayment"] + collected * 0.5
        band = f["revenue"] * f["volatility"] / 100 * math.sqrt(i + 1) * 0.5
        out.append({"month": f"M{i + 1}", "balance": math.floor(balance + 0.5), "low": math.floor(balance - band + 0.5)})
    return out

def verify(business, records):
    by_id, seen, out = {r["id"]: r for r in records}, {}, []
    for r in records:
        status, reason, ref = r["status"], r["note"], r.get("linked")
        if r["kind"] == "Invoice":
            key = (r["counterparty"], r["amount"], r["date"])
            paid = by_id.get(ref)
            if key in seen:
                status, reason = "Duplicate", f"Same counterparty, amount and date as {seen[key]}."
            elif not paid:
                status, reason = "Missing", "No matching payment record."
            elif abs(paid["amount"] - r["amount"]) > 1:
                status, reason = ("Partial" if status == "Partial" else "Inconsistent"), f"Paid {paid['amount']} against invoice {r['amount']}."
            seen.setdefault(key, r["id"])
        out.append({"evidence_id": r["id"], "status": status, "reason": reason, "transaction_ref": ref, "timestamp": r["date"]})
    out += [{"evidence_id": None, "status": "Missing", "reason": m, "transaction_ref": None, "timestamp": None} for m in business["missing"]]
    return out

def cashflow(b, records):
    f = b["financials"]
    net = f["revenue"] - f["expenses"]
    after_debt = net - f["repayment"]
    payments = [r["amount"] for r in records if r["kind"] == "Payment"]
    return {
        "monthly_revenue": f["revenue"], "monthly_outflow": f["expenses"] + f["repayment"], "net_cashflow": after_debt,
        "expense_ratio": f["expenses"] / f["revenue"] if f["revenue"] else None, "volatility_pct": f["volatility"],
        "available_liquidity": b["cash"], "runway_months": b["cash"] / -after_debt if after_debt < 0 else None,
        "average_payment": sum(payments) / len(payments) if payments else None, "payment_refs": [r["id"] for r in records if r["kind"] == "Payment"],
        "unavailable": ["revenue consistency", "month-over-month change", "payment delay"],
        "basis": "Declared monthly financials and matched payments. No transaction ledger exists.",
    }
