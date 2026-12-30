# Benchmark artifacts (none are included)

Put these here (or set `BENCHMARK_ARTIFACT_DIR`), then follow `../API.md`.

| File | Required | What it is |
|---|---|---|
| model file | yes | The trained model: joblib, or XGBoost JSON |
| preprocessor file | if separate | The fitted preprocessing pipeline (joblib) |
| calibrator file | if separate | The fitted probability calibrator (joblib) |
| `manifest.json` | yes | Written by `python -m app.ml_benchmark.register` |
| `evaluation.json` | for charts and matrices | Written by `python -m app.ml_benchmark.evaluate` |

Only load files you created: joblib files can execute code when opened.
