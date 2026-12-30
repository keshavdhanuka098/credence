"""Recompute every reported metric from the saved predictions and check file hashes."""
import json, sys
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, roc_auc_score
from app.ml_benchmark import artifacts, config
from run_research_benchmark import scores

out = config.artifact_dir() / "research"
r = json.loads((out / "results.json").read_text())
bad = [n for n, h in r["traceability"]["files"].items() if artifacts.sha256(out / n) != h]
if artifacts.sha256(Path(__file__).parent / "run_research_benchmark.py") != r["traceability"]["pipeline_sha256"]:
    bad.append("pipeline changed since the run")
va, te = (pd.read_csv(out / f"{n}_predictions.csv") for n in ("validation", "test"))
close = lambda a, b: np.isclose(a, b, rtol=0, atol=1e-9)
for k, m in r["models"].items():
    t = max(np.arange(1, 100) / 100, key=lambda t: scores(va.actual, va[k], t)["f1"])
    if not close(t, m["selected_threshold"]): bad.append(f"{k}: threshold")
    got = {**scores(te.actual, te[k], t), "roc_auc": roc_auc_score(te.actual, te[k]), "pr_auc": average_precision_score(te.actual, te[k])}
    bad += [f"{k}: {n}" for n, v in got.items() if n != "confusion_matrix" and not close(v, m["test"][n])]
    if got["confusion_matrix"] != m["test"]["confusion_matrix"]: bad.append(f"{k}: confusion matrix")
print("FAIL " + "; ".join(bad) if bad else "PASS: metrics and files match results.json")
sys.exit(bool(bad))
