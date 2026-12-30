"""Score the ORIGINAL held-out test set with the saved artifacts and write evaluation.json.

python -m app.ml_benchmark.evaluate held_out_test.csv --target "default payment next month"

Nothing is fitted. Passing training rows would inflate every figure.
"""
import argparse
import json

from . import artifacts, config

def evaluate(csv_path, target: str) -> dict:
    import numpy as np
    import pandas as pd
    from sklearn.metrics import average_precision_score, precision_recall_curve, roc_auc_score, roc_curve

    bundle = artifacts.load()
    reverse = {v: k for k, v in bundle.columns.items()}
    data = pd.read_csv(csv_path).rename(columns=reverse)
    if missing := [c for c in [*artifacts.COLUMNS, target] if c not in data.columns]:
        raise ValueError(f"Missing columns: {missing}")
    y = data[target].to_numpy()
    if set(np.unique(y)) != {0, 1}:
        raise ValueError("Target must contain both 0 and 1, and nothing else")
    p = np.array(bundle.predict(data[artifacts.COLUMNS].to_dict("records")))

    def matrix(t):
        flag = p >= t
        return {"tn": int((~flag & (y == 0)).sum()), "fp": int((flag & (y == 0)).sum()),
                "fn": int((~flag & (y == 1)).sum()), "tp": int((flag & (y == 1)).sum())}

    matrices = {f"{t:.3f}": matrix(t) for t in config.THRESHOLDS}
    c = matrices[f"{config.THRESHOLDS[0]:.3f}"]
    bins, ece = [], 0.0
    index = np.minimum((p * 10).astype(int), 9)
    for i in range(10):
        m = index == i
        if not m.any():
            continue
        predicted, observed, n = float(p[m].mean()), float(y[m].mean()), int(m.sum())
        bins.append({"mean_predicted": predicted, "observed_rate": observed, "count": n})
        ece += n / len(y) * abs(predicted - observed)

    def thin(xs, ys, limit=200):
        keep = np.unique(np.linspace(0, len(xs) - 1, min(limit, len(xs))).astype(int))
        return [[float(xs[i]), float(ys[i])] for i in keep]

    fpr, tpr, _ = roc_curve(y, p)
    precision, recall, _ = precision_recall_curve(y, p)
    return {
        "artifact_fingerprint": bundle.fingerprint,
        "test_data_sha256": artifacts.sha256(__import__("pathlib").Path(csv_path)),
        "test_rows": int(len(y)),
        "metrics": {
            "roc_auc": float(roc_auc_score(y, p)), "pr_auc": float(average_precision_score(y, p)),
            "precision": c["tp"] / max(c["tp"] + c["fp"], 1), "recall": c["tp"] / (c["tp"] + c["fn"]),
            "f1": 2 * c["tp"] / max(2 * c["tp"] + c["fp"] + c["fn"], 1), "calibration_error": ece,
        },
        "calibration_method": "expected calibration error, 10 equal-width bins",
        "confusion_matrices": matrices,
        "roc_curve": thin(fpr, tpr),
        "pr_curve": thin(recall[::-1], precision[::-1]),
        "calibration_bins": bins,
    }

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv")
    parser.add_argument("--target", default="default payment next month")
    a = parser.parse_args(argv)
    result = evaluate(a.csv, a.target)
    out = config.artifact_dir() / "evaluation.json"
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result["metrics"], indent=2))
    print(f"Wrote {out}")

if __name__ == "__main__":
    main()
