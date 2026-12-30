# Public credit benchmark API

Dataset: UCI Default of Credit Card Clients, **Taiwanese credit-card data from 2005**.
**For research demonstration only. This model must NEVER influence Credence's Indian MSME business scores, assessments or simulations.**

Base path: `/v1/research/credit-benchmark`. Full schemas are at `/docs`.

| Method and path | Returns |
|---|---|
| GET `/status` | `ready`, `artifacts_missing` or `artifacts_invalid`, with problems, version warnings and installation steps |
| GET `/metrics` | `evaluated` figures and `test_rows` (null without an evaluation), and the `research` run |
| GET `/thresholds` | 0.266 and 0.50, each with `evaluated` results or null |
| GET `/curves` | ROC, precision-recall and calibration points. 404 without a matching evaluation |
| POST `/predictions` | 201 with probability and both decisions. 422 invalid input. 503 artifacts unavailable |
| GET `/predictions/{id}` | A stored prediction |

## Prediction body
All 23 fields are required; unknown fields are rejected: `LIMIT_BAL, SEX, EDUCATION, MARRIAGE, AGE, PAY_0, PAY_2`–`PAY_6, BILL_AMT1`–`BILL_AMT6, PAY_AMT1`–`PAY_AMT6`.

## Installing the artifacts
1. `pip install -r requirements-benchmark.txt`, pinned to the training versions.
2. Copy the trained model and fitted preprocessor into `artifacts/`.
3. From `backend/`: `python -m app.ml_benchmark.register --model model.joblib --preprocessor preprocessor.joblib --version v1`
   (omit `--preprocessor` if the model file is a full pipeline; add `--calibrator` if calibration is saved separately; XGBoost JSON uses `--format xgboost_json`).
4. With the original held-out test set: `python -m app.ml_benchmark.evaluate test.csv --target "default payment next month"`
5. Restart the backend.

If your training columns have other names, add `"column_map": {"PAY_0": "your_name"}` to `manifest.json`.
If the pipeline uses your own functions or classes, their code must be importable by the backend.
The preprocessor receives a pandas DataFrame of the 23 columns in the order above.

## Caveats
- `evaluate` reports calibration error as ECE over 10 equal-width bins.
- The SHA-256 checks catch swapped or corrupted files. They do not make an untrusted joblib file safe.
- Access control and rate limits are described in the root README. Predictions, including inputs, are stored in `benchmark.db`.
