import math
import networkx as nx

def clamp(v, a, b):
    return min(b, max(a, v))

def category(score, low=660, high=585):
    return "Low" if score > low else "Moderate" if score > high else "High"

def assess(b):
    f = b["financials"]
    rev, net = max(f["revenue"], 1), f["revenue"] - f["expenses"]
    terms = [
        ("coverage", clamp(net / max(f["repayment"], 1), -1, 5), 1.8, -0.55),
        ("margin", clamp(net / rev, -0.5, 0.5), 0.16, -4.0),
        ("receivableDays", clamp(f["receivables"] / rev * 30, 0, 180), 45, 0.014),
        ("burden", clamp(f["repayment"] / rev, 0, 0.6), 0.09, 5.0),
        ("volatility", f["volatility"], 24, 0.03),
        ("verification", b["verification"], 0.8, -2.6),
        ("anomalies", b["anomalies"], 1, 0.28),
    ]
    parts = [{"key": k, "value": v, "points": -w * (v - ref) * 70} for k, v, ref, w in terms]
    total = sum(p["points"] for p in parts)
    score = math.floor(650 + total + 0.5)
    return {
        "score": score,
        "category": category(score),
        "contributions": sorted(parts, key=lambda p: -abs(p["points"])),
        "missing_information": b["missing"],
        "uncertainty": "heuristic: " + ("higher" if len(b["missing"]) > 1 or b["verification"] < 0.75 else "lower"),
        "model": {"status": "baseline_rule_engine", "version": "scorecard-1"},
    }

def simulate(b, revenue_cut=0, expense_increase=0, delay=0, cash_cut=0, debt_increase=0, months=12):
    f = b["financials"]
    revenue = f["revenue"] * (1 - revenue_cut)
    net = revenue - f["expenses"] * (1 + expense_increase) - f["repayment"] * (1 + debt_increase)
    balance, pool, path = b["cash"] * (1 - cash_cut), f["receivables"], []
    for m in range(months):
        collected = pool * 0.2 if m >= delay else 0
        pool -= collected
        balance += net + collected * 0.5
        path.append(round(balance))
    runway = next((i for i, v in enumerate(path) if v < 0), None)
    return {
        "monthly_net": round(net),
        "balances": path,
        "runway_months": runway,
        "shortfall": max(0, -min(path)),
        "stress": "High" if runway is not None else "Moderate" if net < 0 else "Low",
        "disclaimer": "Simulation, not a forecast.",
    }

def graph(entities, links):
    g = nx.DiGraph([(t["from"], t["to"]) for t in links])
    flagged = {(t["from"], t["to"]): t for t in links if t.get("flag")}
    patterns = []
    for c in nx.simple_cycles(g):
        edges = list(zip(c, c[1:] + c[:1]))
        patterns.append({"type": "circular_path", "nodes": c, "transactions": [f"{a}>{z}" for a, z in edges],
                         "explanation": "Funds can return to their origin. Suspicious, not confirmed fraud.",
                         "flagged_edges": sum(e in flagged for e in edges)})
    for node in g.nodes:
        inbound = [t for t in links if t["to"] == node]
        total = sum(t["volume"] for t in inbound)
        for t in inbound:
            if len(inbound) > 2 and t["volume"] / total > 0.5:
                patterns.append({"type": "concentration", "nodes": [t["from"], node], "transactions": [f'{t["from"]}>{node}'], "explanation": "Over half of inflows come from one counterparty. Unusual, not evidence of fraud.", "flagged_edges": 0})
    for t in links:
        if t["count"] >= 25:
            patterns.append({"type": "repeated_transfers", "nodes": [t["from"], t["to"]], "transactions": [f'{t["from"]}>{t["to"]}'], "explanation": "25 or more transfers in 90 days. Often ordinary trade.", "flagged_edges": 0})
    return {"entities": entities, "links": links, "patterns": patterns}
