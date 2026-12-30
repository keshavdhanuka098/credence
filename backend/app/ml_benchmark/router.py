"""Research Lab: public credit benchmark. Independent of the MSME Intelligence Engine."""
from fastapi import APIRouter, HTTPException

from . import artifacts, config, store
from .schemas import CardClient, PredictionOut, Status

router = APIRouter(prefix="/v1/research/credit-benchmark", tags=["Research Lab: public credit benchmark"])
META = {"dataset": config.DATASET, "disclaimer": config.DISCLAIMER}

def _state():
    try:
        bundle = artifacts.load()
    except artifacts.ArtifactError as e:
        return None, None, e
    return bundle, artifacts.evaluation(bundle), None

@router.get("/status", response_model=Status)
def status():
    """Whether the saved artifacts loaded, and what is wrong if they did not."""
    bundle, ev, error = _state()
    return {**META, "status": error.status if error else "ready", "problems": error.problems if error else [],
            "warnings": bundle.warnings if bundle else [], "model_version": bundle.version if bundle else None,
            "evaluation_available": ev is not None,
            "instructions": config.INSTALL_STEPS if error or ev is None else []}

@router.get("/metrics")
def metrics():
    """Figures reproduced from the loaded artifacts, or null."""
    _, ev, _ = _state()
    return {**META, "evaluated": ev["metrics"] if ev else None,
            "test_rows": ev["test_rows"] if ev else None, "research": artifacts.research()}

@router.get("/thresholds")
def thresholds():
    """Compare 0.266 and 0.50 using the saved artifacts. `evaluated` is null without an evaluation."""
    _, ev, _ = _state()
    out = []
    for t in config.THRESHOLDS:
        matrix = ev["confusion_matrices"][f"{t:.3f}"] if ev else None
        out.append({"threshold": t,
                    "evaluated": {"source": "reproduced_from_artifacts", **artifacts.scores(matrix),
                                  "confusion_matrix": matrix} if matrix else None})
    return {**META, "thresholds": out}

@router.get("/curves")
def curves():
    """ROC, precision-recall and calibration points. 404 until evaluation.json exists."""
    _, ev, _ = _state()
    if not ev:
        raise HTTPException(404, "NOT_AVAILABLE: no evaluation.json matching the loaded artifacts")
    return {**META, **{k: ev[k] for k in ("roc_curve", "pr_curve", "calibration_bins")}}

@router.post("/predictions", status_code=201, response_model=PredictionOut,
             responses={503: {"description": "Artifacts missing or invalid; no prediction is made"}})
def predict(body: CardClient):
    """Score one Taiwanese card-client record with the saved model."""
    inputs = body.model_dump()
    try:
        bundle = artifacts.load()
        probability = bundle.predict([inputs])[0]
    except artifacts.ArtifactError as e:
        raise HTTPException(503, {"code": e.status, "problems": e.problems})
    except Exception as e:
        raise HTTPException(503, {"code": "artifacts_invalid", "problems": [f"{type(e).__name__}: {e}"]})
    return store.save({**META, "inputs": inputs, "probability": probability,
                       "decisions": [{"threshold": t, "flagged": probability >= t} for t in config.THRESHOLDS],
                       "model_version": bundle.version, "model_sha256": bundle.model_sha256})

@router.get("/predictions/{rid}", response_model=PredictionOut)
def prediction(rid: int):
    if found := store.get(rid):
        return found
    raise HTTPException(404, "Benchmark prediction not found")
