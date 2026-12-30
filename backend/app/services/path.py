from .engines import assess

FIN = {"revenue": lambda v: v * 1.5, "expenses": lambda v: v * 0.6, "receivables": lambda v: 0, "repayment": lambda v: 0, "volatility": lambda v: min(v, 5)}
KEYS = [*FIN, "verification", "anomalies"]

def trust_path(b, low, high):
    def pd(x):
        return 650 + sum(c["points"] for c in assess(x)["contributions"])

    def get(k):
        return b["financials"][k] if k in FIN else b[k]

    def move(x, k, s):
        goal = FIN[k](get(k)) if k in FIN else 1 if k == "verification" else 0
        v = get(k) + (goal - get(k)) * s
        if k in FIN:
            return {**x, "financials": {**x["financials"], k: v}}
        return {**x, k: int(v // 1) if k == "anomalies" else v}

    now = pd(b)
    if now > low:
        return {"target": None, "options": [], "combined": None}
    limit = low if now > high else high

    def smallest(apply):
        if pd(apply(1)) <= limit:
            return None
        lo, hi = 0, 1
        for _ in range(40):
            mid = (lo + hi) / 2
            if pd(apply(mid)) > limit:
                hi = mid
            else:
                lo = mid
        return hi

    def everything(s):
        x = b
        for k in KEYS:
            x = move(x, k, s)
        return x

    options = []
    for k in KEYS:
        s = smallest(lambda x: move(b, k, x))
        if s is not None:
            y = move(b, k, s)
            options.append({"lever": k, "from": get(k), "to": y["financials"][k] if k in FIN else y[k], "effort": s})
    return {"target": "Low" if limit == low else "Moderate", "options": sorted(options, key=lambda o: o["effort"]), "combined": smallest(everything)}
