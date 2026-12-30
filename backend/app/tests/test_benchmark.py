"""Benchmark tests. The model here is a STUB built in a temp folder to exercise the plumbing.
It is not the UCI model and its outputs say nothing about real performance."""
import ast
import json
import os
import tempfile
from pathlib import Path

os.environ.setdefault("DATABASE_URL", f"sqlite:///{tempfile.mkdtemp()}/t.db")
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect

from app.main import app
from app.ml_benchmark import artifacts, config, register, store

BASE = "/v1/research/credit-benchmark"
ROOT = Path(__file__).parents[2].parent
CLIENT = {"LIMIT_BAL": 50000, "SEX": 2, "EDUCATION": 2, "MARRIAGE": 1, "AGE": 35,
          **{f"PAY_{i}": 0 for i in (0, 2, 3, 4, 5, 6)},
          **{f"BILL_AMT{i}": 10000 for i in range(1, 7)}, **{f"PAY_AMT{i}": 1000 for i in range(1, 7)}}

class StubModel:
    """Probability = AGE / 100. Test double only."""
    def predict_proba(self, x):
        return [[1 - a / 100, a / 100] for a in x["AGE"]]

@pytest.fixture(autouse=True)
def isolated(tmp_path, monkeypatch):
    monkeypatch.setenv("BENCHMARK_ARTIFACT_DIR", str(tmp_path))
    monkeypatch.setenv("BENCHMARK_DATABASE_URL", f"sqlite:///{tmp_path}/bench.db")
    artifacts.reset()
    yield tmp_path
    artifacts.reset()

@pytest.fixture
def api():
    with TestClient(app) as c:
        yield c

@pytest.fixture
def stub(isolated):
    joblib = pytest.importorskip("joblib")
    pytest.importorskip("pandas")
    joblib.dump(StubModel(), isolated / "model.joblib")
    register.main(["--model", "model.joblib", "--version", "stub"])
    return isolated

def test_missing_artifacts_make_no_prediction(api):
    s = api.get(f"{BASE}/status").json()
    assert s["status"] == "artifacts_missing" and s["problems"]
    r = api.post(f"{BASE}/predictions", json=CLIENT)
    assert r.status_code == 503 and "probability" not in r.text
    assert api.get(f"{BASE}/curves").status_code == 404

def test_no_figures_without_artifacts(api):
    m = api.get(f"{BASE}/metrics").json()
    assert m["evaluated"] is None and m["research"] is None and "reported" not in m
    assert "2005" in m["dataset"] and "NEVER" in m["disclaimer"]
    rows = api.get(f"{BASE}/thresholds").json()["thresholds"]
    assert [r["threshold"] for r in rows] == [0.266, 0.5]
    assert all(r["evaluated"] is None and "reported" not in r for r in rows)

def test_status_gives_install_steps(api):
    steps = " ".join(api.get(f"{BASE}/status").json()["instructions"])
    for needed in ("requirements-benchmark.txt", "ml_benchmark.register", "ml_benchmark.evaluate"):
        assert needed in steps

def test_prediction_is_stored(api, stub):
    r = api.post(f"{BASE}/predictions", json=CLIENT)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["probability"] == pytest.approx(0.35)
    assert [d["flagged"] for d in body["decisions"]] == [True, False]
    assert api.get(f"{BASE}/predictions/{body['id']}").json() == body
    assert api.get(f"{BASE}/predictions/999999").status_code == 404

def test_input_validation(api, stub):
    for bad in ({**CLIENT, "SEX": 3}, {**CLIENT, "business_id": "1001"}, {k: v for k, v in CLIENT.items() if k != "AGE"}):
        assert api.post(f"{BASE}/predictions", json=bad).status_code == 422

def test_tampered_model_is_rejected(api, stub):
    with open(stub / "model.joblib", "ab") as f:
        f.write(b"x")
    s = api.get(f"{BASE}/status").json()
    assert s["status"] == "artifacts_invalid" and "SHA-256" in s["problems"][0]
    assert api.post(f"{BASE}/predictions", json=CLIENT).status_code == 503

def test_manifest_cannot_escape_folder(api, stub):
    m = json.loads((stub / "manifest.json").read_text())
    m["model"]["file"] = "../model.joblib"
    (stub / "manifest.json").write_text(json.dumps(m))
    assert api.get(f"{BASE}/status").json()["status"] == "artifacts_invalid"

def test_evaluate_fills_matrices_and_curves(api, stub):
    pytest.importorskip("sklearn")
    import pandas as pd
    from app.ml_benchmark import evaluate
    rows = [{**CLIENT, "AGE": age, "y": y} for age, y in ((20, 0), (30, 0), (40, 1), (60, 1), (70, 0))]
    pd.DataFrame(rows).to_csv(stub / "test.csv", index=False)
    evaluate.main([str(stub / "test.csv"), "--target", "y"])
    a, b = api.get(f"{BASE}/thresholds").json()["thresholds"]
    assert a["evaluated"]["confusion_matrix"] == {"tn": 1, "fp": 2, "fn": 0, "tp": 2}
    assert b["evaluated"]["confusion_matrix"] == {"tn": 2, "fp": 1, "fn": 1, "tp": 1}
    assert api.get(f"{BASE}/curves").json()["calibration_bins"]
    assert api.get(f"{BASE}/metrics").json()["evaluated"]
    data = json.loads((stub / "evaluation.json").read_text())
    (stub / "evaluation.json").write_text(json.dumps({**data, "artifact_fingerprint": "other"}))
    assert api.get(f"{BASE}/curves").status_code == 404

def test_msme_outputs_unchanged_and_databases_separate(api, stub):
    snapshot = lambda: (api.get("/v1/portfolio/assessments").json(), api.get("/v1/businesses").json(),
                        api.get("/v1/models/current").json())
    before = snapshot()
    assert api.post(f"{BASE}/predictions", json=CLIENT).status_code == 201
    assert snapshot() == before
    assert inspect(create_engine(config.database_url())).get_table_names() == ["benchmark_predictions"]
    assert "benchmark_predictions" not in inspect(create_engine(config.msme_database_url())).get_table_names()

def test_shared_database_is_refused(monkeypatch):
    monkeypatch.setenv("BENCHMARK_DATABASE_URL", config.msme_database_url())
    with pytest.raises(RuntimeError, match="MSME"):
        store.sessions()

def _imports(path: Path) -> list[str]:
    out = []
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            out += [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            prefix = "." * node.level + (node.module + "." if node.module else "")
            out += [prefix + a.name for a in node.names]
    return out

def test_code_isolation():
    backend = ROOT / "backend/app"
    for f in (backend / "ml_benchmark").glob("*.py"):
        for name in _imports(f):
            assert not name.startswith(("..", "app.")), f"{f.name} imports {name}"
    for f in backend.rglob("*.py"):
        if "ml_benchmark" in f.parts or "tests" in f.parts or f.name == "main.py":
            continue
        assert not any("ml_benchmark" in n for n in _imports(f)), f"{f} depends on the benchmark"
    page = (ROOT / "frontend/src/pages/Benchmark.tsx").read_text(encoding="utf-8")
    service = (ROOT / "frontend/src/services/benchmark.ts").read_text(encoding="utf-8")
    for banned in ("data/demo", "lib/model", "lib/useCalc", "/v1/calculate", "/v1/assessments", "/v1/simulations"):
        assert banned not in page + service
