
from pathlib import Path
import json
import joblib
import pandas as pd

from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    roc_auc_score,
    average_precision_score,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)
from xgboost import XGBClassifier

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "datasets" / "default_of_credit_card_clients.xls"
OUT = ROOT / "app" / "ml_benchmark" / "artifacts"
OUT.mkdir(parents=True, exist_ok=True)

print("Loading dataset...")
df = pd.read_excel(DATA, header=1)
df.columns = df.columns.astype(str).str.strip()

target = "default payment next month"
if target not in df.columns:
    raise ValueError(f"Target not found. Available columns: {list(df.columns)}")

df = df.drop(columns=["ID"], errors="ignore")
X = df.drop(columns=[target])
y = df[target].astype(int)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print("Training XGBoost...")
model = XGBClassifier(
    n_estimators=350,
    max_depth=4,
    learning_rate=0.05,
    subsample=0.85,
    colsample_bytree=0.85,
    eval_metric="logloss",
    tree_method="hist",
    random_state=42,
    n_jobs=-1
)

model.fit(X_train, y_train)

pred = model.predict(X_test)
prob = model.predict_proba(X_test)[:, 1]

metrics = {
    "dataset": "UCI Default of Credit Card Clients",
    "test_samples": len(y_test),
    "accuracy": float(accuracy_score(y_test, pred)),
    "precision": float(precision_score(y_test, pred, zero_division=0)),
    "recall": float(recall_score(y_test, pred, zero_division=0)),
    "f1": float(f1_score(y_test, pred, zero_division=0)),
    "roc_auc": float(roc_auc_score(y_test, prob)),
    "pr_auc": float(average_precision_score(y_test, prob)),
    "confusion_matrix": confusion_matrix(y_test, pred).tolist()
}

joblib.dump(model, OUT / "credit_benchmark_model.joblib")

with open(OUT / "training_metrics.json", "w") as f:
    json.dump(metrics, f, indent=2)

(OUT / "manifest.json").write_text(json.dumps({
    "model": "XGBoost",
    "dataset": metrics["dataset"],
    "features": list(X.columns),
    "target": target,
    "random_state": 42
}, indent=2))

pd.DataFrame({
    "actual": y_test,
    "predicted": pred,
    "probability": prob
}).to_csv(ROOT / "datasets" / "credit_benchmark_heldout_test.csv", index=False)

print("\nTRAINING COMPLETE")
print(json.dumps(metrics, indent=2))
print(f"\nArtifacts saved to: {OUT}")
