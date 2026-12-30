"""python -m app.ml.train data.csv "where the labels came from"
Columns: business_id, as_of_date, label_date, default_12m, and FEATURES."""
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

FEATURES = ["coverage", "margin", "receivableDays", "burden", "volatility", "verification", "anomalies"]

def split(csv_path):
    import pandas as pd
    data = pd.read_csv(csv_path, parse_dates=["as_of_date", "label_date"], dtype={"business_id": str})
    need = ["business_id", "as_of_date", "label_date", "default_12m", *FEATURES]
    if missing := set(need) - set(data.columns):
        raise ValueError(f"Missing columns: {sorted(missing)}")
    if len(data) < 500 or data[need].isna().any().any():
        raise ValueError("Need at least 500 rows with no empty values")
    if not data.default_12m.isin([0, 1]).all() or data.duplicated(["business_id", "as_of_date"]).any():
        raise ValueError("Labels must be 0 or 1, one row per business per date")
    if (data.label_date <= data.as_of_date).any():
        raise ValueError("label_date must follow as_of_date")
    a, b = data.as_of_date.quantile([0.6, 0.8])
    test = data[data.as_of_date > b]
    valid = data[(data.as_of_date > a) & (data.as_of_date <= b) & (data.label_date < test.as_of_date.min()) & ~data.business_id.isin(test.business_id)]
    later = pd.concat([valid, test]).business_id
    fit = data[(data.as_of_date <= a) & (data.label_date < valid.as_of_date.min()) & ~data.business_id.isin(later)]
    if any(p.default_12m.nunique() < 2 for p in (fit, valid, test)):
        raise ValueError("Each split needs both classes after removing leakage")
    return fit, valid, test

def train(csv_path, provenance, out_dir="artifacts"):
    from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
    from xgboost import XGBClassifier
    if len(provenance.strip()) < 10:
        raise ValueError("Describe the data source")
    fit, valid, test = split(csv_path)
    weight = (fit.default_12m == 0).sum() / (fit.default_12m == 1).sum()
    model = XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.03, scale_pos_weight=weight, random_state=42, early_stopping_rounds=30, eval_metric="aucpr")
    model.fit(fit[FEATURES], fit.default_12m, eval_set=[(valid[FEATURES], valid.default_12m)], verbose=False)
    p = model.predict_proba(test[FEATURES])[:, 1]
    version = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
    out = Path(out_dir)
    out.mkdir(exist_ok=True)
    model.save_model(out / f"model-{version}.json")
    meta = {"version": version, "provenance": provenance, "data_sha256": hashlib.sha256(Path(csv_path).read_bytes()).hexdigest(), "features": FEATURES, "seed": 42,
            "rows": {"train": len(fit), "validation": len(valid), "test": len(test)},
            "metrics": {"roc_auc": float(roc_auc_score(test.default_12m, p)), "pr_auc": float(average_precision_score(test.default_12m, p)), "brier_uncalibrated": float(brier_score_loss(test.default_12m, p))}}
    (out / f"model-{version}.meta.json").write_text(json.dumps(meta, indent=2))
    return meta

if __name__ == "__main__":
    print(train(*sys.argv[1:3]))
