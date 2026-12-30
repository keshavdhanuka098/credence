"""Loads saved artifacts. Never fits, retrains or substitutes a model."""
import hashlib
import json
from dataclasses import dataclass, field
from importlib import metadata
from pathlib import Path

from . import config

COLUMNS = ["LIMIT_BAL", "SEX", "EDUCATION", "MARRIAGE", "AGE",
           "PAY_0", "PAY_2", "PAY_3", "PAY_4", "PAY_5", "PAY_6",
           *[f"BILL_AMT{i}" for i in range(1, 7)], *[f"PAY_AMT{i}" for i in range(1, 7)]]
FORMATS = ("joblib", "xgboost_json")

class ArtifactError(Exception):
    def __init__(self, status: str, problems: list[str]):
        super().__init__("; ".join(problems))
        self.status, self.problems = status, problems

def scores(c: dict) -> dict:
    tp, fp, fn = c["tp"], c["fp"], c["fn"]
    return {"precision": tp / (tp + fp) if tp + fp else None,
            "recall": tp / (tp + fn) if tp + fn else None,
            "f1": 2 * tp / (2 * tp + fp + fn) if tp + fp + fn else None}

def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()

@dataclass
class Bundle:
    model: object
    preprocessor: object | None
    calibrator: object | None
    version: str
    model_sha256: str
    fingerprint: str
    columns: dict[str, str]
    warnings: list[str] = field(default_factory=list)

    def predict(self, rows: list[dict]) -> list[float]:
        import numpy as np
        import pandas as pd
        x = pd.DataFrame(rows)[COLUMNS].rename(columns=self.columns)
        if self.preprocessor is not None:
            x = self.preprocessor.transform(x)
        p = np.asarray(self.model.predict_proba(x))[:, 1]
        if self.calibrator is not None:
            if hasattr(self.calibrator, "predict_proba"):
                p = np.asarray(self.calibrator.predict_proba(p.reshape(-1, 1)))[:, 1]
            else:
                p = np.asarray(self.calibrator.predict(p))
        if not (np.isfinite(p).all() and (p >= 0).all() and (p <= 1).all()):
            raise ArtifactError("artifacts_invalid", ["Model returned a value that is not a probability"])
        return [float(v) for v in p]

def _checked_file(root: Path, spec: dict, role: str) -> Path:
    name = spec.get("file", "")
    if not name or Path(name).name != name:
        raise ArtifactError("artifacts_invalid", [f"{role}: 'file' must be a plain file name"])
    path = root / name
    if not path.is_file():
        raise ArtifactError("artifacts_missing", [f"{role} file not found: {name}"])
    if sha256(path) != spec.get("sha256"):
        raise ArtifactError("artifacts_invalid", [f"{role}: SHA-256 does not match manifest.json"])
    return path

def _load() -> Bundle:
    root = config.artifact_dir()
    manifest_path = root / "manifest.json"
    if not manifest_path.is_file():
        raise ArtifactError("artifacts_missing", [
            "manifest.json", "trained model file", "fitted preprocessing pipeline (unless it is inside the model file)"])
    try:
        m = json.loads(manifest_path.read_text(encoding="utf-8"))
        # Every file is hashed before any of them is deserialised.
        model_path = _checked_file(root, m["model"], "model")
        extra = {k: _checked_file(root, m[k], k) if m.get(k) else None for k in ("preprocessor", "calibrator")}
        fmt = m["model"].get("format", "joblib")
        if fmt not in FORMATS:
            raise ArtifactError("artifacts_invalid", [f"model format must be one of {FORMATS}"])
        columns = m.get("column_map", {})
        if unknown := set(columns) - set(COLUMNS):
            raise ArtifactError("artifacts_invalid", [f"column_map has unknown keys: {sorted(unknown)}"])
        warnings = []
        for package, wanted in m.get("library_versions", {}).items():
            try:
                have = metadata.version(package)
            except metadata.PackageNotFoundError:
                have = "not installed"
            if have != wanted:
                warnings.append(f"{package} is {have}; artifacts were saved with {wanted}")
        import joblib
        if fmt == "xgboost_json":
            from xgboost import XGBClassifier
            model = XGBClassifier()
            model.load_model(model_path)
        else:
            model = joblib.load(model_path)
        parts = {k: joblib.load(p) if p else None for k, p in extra.items()}
        if not hasattr(model, "predict_proba"):
            raise ArtifactError("artifacts_invalid", ["model has no predict_proba method"])
        fingerprint = hashlib.sha256("".join(sha256(p) if p else "-" for p in (model_path, *extra.values())).encode()).hexdigest()
        return Bundle(model, parts["preprocessor"], parts["calibrator"], str(m["model_version"]),
                      sha256(model_path), fingerprint, columns, warnings)
    except ArtifactError:
        raise
    except Exception as e:
        raise ArtifactError("artifacts_invalid", [f"{type(e).__name__}: {e}"]) from e

_cache: Bundle | None = None

def load() -> Bundle:
    """Successful loads are cached until restart; failures are retried."""
    global _cache
    if _cache is None:
        _cache = _load()
    return _cache

def reset() -> None:
    global _cache
    _cache = None

def evaluation(bundle: Bundle) -> dict | None:
    """evaluation.json, only if it was produced by the loaded artifacts."""
    path = config.artifact_dir() / "evaluation.json"
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if data["artifact_fingerprint"] != bundle.fingerprint:
            return None
        n = data["test_rows"]
        for t in config.THRESHOLDS:
            if sum(data["confusion_matrices"][f"{t:.3f}"][k] for k in ("tn", "fp", "fn", "tp")) != n:
                return None
        data["roc_curve"], data["pr_curve"], data["calibration_bins"], data["metrics"]
        return data
    except (ValueError, KeyError, TypeError):
        return None

def research() -> dict | None:
    """research/results.json, only if it matches the loaded artifacts."""
    try:
        data = json.loads((config.artifact_dir() / "research" / "results.json").read_text(encoding="utf-8"))
        return data if data["artifact_fingerprint"] == load().fingerprint else None
    except (ArtifactError, OSError, ValueError, KeyError, TypeError):
        return None
