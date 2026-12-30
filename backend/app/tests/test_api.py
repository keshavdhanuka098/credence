import json, os, tempfile
from pathlib import Path
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/t.db"
import pytest
from fastapi.testclient import TestClient
from app import security
from app.main import app
from app.seed.seed_data import seed

DATA = json.loads((Path(__file__).parents[1] / "seed/data.json").read_text(encoding="utf-8"))

@pytest.fixture(scope="module")
def api():
    with TestClient(app) as c:
        yield c

def test_seed_is_idempotent(api):
    seed()
    assert len(api.get("/v1/businesses").json()) == len(DATA["businesses"])

def test_scores_match_frontend(api):
    for bid, score in DATA["expected"].items():
        assert api.post(f"/v1/assessments/{bid}").json()["score"] == score

def test_records(api):
    assert api.get("/v1/businesses/1001/evidence").json()
    assert api.get("/v1/businesses/1001/transactions").json()

def test_cycle_detected(api):
    assert any(p["flagged_edges"] == 3 for p in api.get("/v1/graph").json()["patterns"])
    assert api.get("/v1/fraud/alerts").json()

def test_simulation(api):
    r = api.post("/v1/simulations", json={"business_id": "1004", "revenue_cut": 0.3}).json()
    assert r["scenario"]["monthly_net"] < r["baseline"]["monthly_net"]
    assert api.get(f"/v1/simulations/{r['id']}").json() == r

def test_errors(api):
    assert api.get("/v1/businesses/nope").status_code == 404
    assert api.get("/v1/assessments/999999").status_code == 404
    assert api.post("/v1/simulations", json={"business_id": "1001", "revenue_cut": 5}).status_code == 422
    assert api.get("/v1/models/current/metrics").status_code == 404

def test_calculation_matches_frontend(api):
    for b in DATA["businesses"]:
        r = api.post("/v1/calculate", json={"business_id": b["id"], "financials": b["financials"], "cash": b["cash"]}).json()
        assert r["assessment"]["score"] == DATA["expected"][b["id"]]
        assert len(r["liquidity"]) == 12

def test_duplicate_invoice():
    from app.services.analysis import verify
    inv = {"id": "A", "kind": "Invoice", "counterparty": "x", "amount": 1, "date": "d", "status": "Verified", "note": ""}
    assert verify({"missing": []}, [inv, {**inv, "id": "B"}])[1]["status"] == "Duplicate"

def test_cashflow_and_limits(api):
    assert api.get("/v1/businesses/1001/cashflow").json()["net_cashflow"] > 0
    assert len(api.get("/v1/businesses/1001/evidence?limit=2").json()) == 2
    assert api.post("/v1/calculate", content=b"x" * 70000).status_code == 413

def test_path_matches_frontend(api):
    for bid, want in DATA["paths"].items():
        got = api.post("/v1/path", json={"business_id": bid}).json()
        assert got["target"] == want["target"]
        assert [o["lever"] for o in got["options"]] == [o["lever"] for o in want["options"]]
        assert [o["to"] for o in got["options"]] == pytest.approx([o["to"] for o in want["options"]])

def test_no_probability_and_portfolio(api):
    p = api.get("/v1/portfolio/assessments").json()
    assert p["summary"]["count"] == len(DATA["businesses"])
    assert all("pd" not in i["assessment"] for i in p["items"])
    assert "probability_of_default" not in api.post("/v1/assessments/1001").json()
    t = api.get("/v1/portfolio/trends").json()
    assert t["cashflow"] == DATA["trends"]["cashflow"] and t["anomaly"] and t["activity"]

def test_training_rejects_bad_data(tmp_path):
    pytest.importorskip("pandas")
    from app.ml.train import split
    (tmp_path / "x.csv").write_text("business_id,as_of_date,label_date\n1,2020-01-01,2021-01-01\n")
    with pytest.raises(ValueError, match="Missing columns"):
        split(tmp_path / "x.csv")


def test_large_bodies_are_refused_with_or_without_content_length():
    big = b"x" * 70000
    chunks = (big[i:i + 10000] for i in range(0, len(big), 10000))
    with TestClient(app) as c:
        assert c.post("/v1/calculate", content=big).status_code == 413
        assert c.post("/v1/calculate", content=chunks).status_code == 413


def test_public_demo_opens_only_what_the_site_needs(monkeypatch):
    monkeypatch.setattr(security, "API_KEY", "k" * 32)
    body = {"business_id": "1001"}
    with TestClient(app) as c:
        assert c.get("/v1/businesses").status_code == 401
        monkeypatch.setattr(security, "PUBLIC_DEMO", True)
        assert c.get("/v1/businesses").status_code == 200
        assert c.post("/v1/path", json=body).status_code == 200
        assert c.post("/v1/simulations", json=body).status_code == 401
        for path in ("/v1/assessments/1", "/v1/simulations/1", "/v1/research/credit-benchmark/predictions/1"):
            assert c.get(path).status_code == 401
