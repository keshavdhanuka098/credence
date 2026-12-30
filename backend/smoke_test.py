"""python smoke_test.py https://your-api  (reads CREDENCE_API_KEY). Creates one test prediction."""
import os, sys, httpx
base, key = sys.argv[1].rstrip("/"), os.environ["CREDENCE_API_KEY"]
c = httpx.Client(base_url=base, headers={"Authorization": f"Bearer {key}"}, timeout=60)
R = "/v1/research/credit-benchmark"
failed = 0
def check(name, ok):
    global failed; failed += not ok; print("PASS" if ok else "FAIL", name)
check("no key is rejected", httpx.post(base + "/v1/simulations", json={}, timeout=60).status_code == 401)
for p in ["/health", "/v1/businesses", "/v1/graph", "/v1/portfolio/assessments", "/v1/portfolio/trends", R + "/status", R + "/metrics", R + "/thresholds", R + "/curves"]:
    check(p, c.get(p).status_code == 200)
check("model ready", c.get(R + "/status").json().get("status") == "ready")
check("research results", bool(c.get(R + "/metrics").json().get("research")))
row = {"LIMIT_BAL": 80000, "SEX": 2, "EDUCATION": 2, "MARRIAGE": 2, "AGE": 31}
row |= {f"PAY_{i}": 0 for i in (0, 2, 3, 4, 5, 6)}
for i in range(1, 7): row |= {f"BILL_AMT{i}": 60000, f"PAY_AMT{i}": 2500}
check("prediction", c.post(R + "/predictions", json=row).status_code == 201)
check("bad input is 422", c.post(R + "/predictions", json={}).status_code == 422)
sys.exit(bool(failed))
