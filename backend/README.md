# Credence backend (Python 3.11+)
## Windows PowerShell
    cd backend
    py -m venv .venv
    .\.venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    python -m app.seed.seed_data
    python -m pytest
    uvicorn app.main:app --port 8000

Environment: `DATABASE_URL` (default `sqlite:///./credence.db`), `CORS_ORIGINS` (default `http://localhost:5173`). Set them with `$env:NAME="value"`.

## Schema
Tables: businesses, evidence, entities, transactions, results, series, schema_version. Startup runs `migrate()`: new tables are created and unapplied entries in `MIGRATIONS` run once. Migration 2 deletes stored assessments from the old probability-based format.

## Endpoints (full JSON schemas at /docs)
| Endpoint | Response |
|---|---|
| GET /health | status, data |
| GET /v1/businesses | Business[]: id, name, sector, city, years, cash, financials, verification, anomalies, missing. Query: sector, offset, limit |
| GET /v1/businesses/{id} | Business |
| GET /v1/businesses/{id}/evidence | Evidence[]: id, businessId, kind, date, amount, counterparty, source, status, confidence, linked, note |
| GET /v1/businesses/{id}/transactions | 90-day flows: id, from, to, volume, count, flag |
| GET /v1/businesses/{id}/verification | evidence_id, status, reason, transaction_ref, timestamp |
| GET /v1/businesses/{id}/cashflow | monthly_revenue, monthly_outflow, net_cashflow, expense_ratio, volatility_pct, available_liquidity, runway_months, average_payment, payment_refs, unavailable, basis |
| GET /v1/graph | entities, links, patterns |
| GET /v1/portfolio/assessments | summary (count, average_score, bands), items (id, assessment, liquidity) |
| GET /v1/portfolio/trends | cashflow, anomaly, activity, source |
| POST /v1/calculate | assessment (score, baseScore, scoreLow, scoreHigh, band, contributions, quality), liquidity |
| POST /v1/path | target, options (lever, from, to, effort), combined |
| POST /v1/assessments/{business_id} | 201: id, business_id, created_at, score, category, contributions, missing_information, uncertainty, model |
| GET /v1/assessments/{id} | stored assessment |
| POST /v1/simulations | 201: id, business_id, created_at, inputs, baseline, scenario (monthly_net, balances, runway_months, shortfall, stress, disclaimer) |
| GET /v1/simulations/{id} | stored simulation |
| GET /v1/fraud/alerts | type, reference, reason. Query: type, offset, limit |
| GET /v1/models/current | status, trained_model |
| GET /v1/models/current/metrics | 404 NOT_TRAINED |

Errors are `{"detail": ...}`: 404 unknown record, 413 body over 64 KB, 422 invalid input.

## Research benchmark (isolated)
Endpoints under `/v1/research/credit-benchmark`: see [app/ml_benchmark/API.md](app/ml_benchmark/API.md). Research only; never an input to the MSME engine.

## Training (optional)
    pip install -r requirements-ml.txt
    python -m app.ml.train labelled.csv "description of the data source"
Needs real labelled MSME data: business_id, as_of_date, label_date, default_12m and the seven features in `app/ml/train.py`. Writes a model file and metadata (version, data hash, provenance, split sizes, test metrics). The API does not serve trained models yet.

## Research benchmark (70:15:15)
From `backend/`: `pip install -r requirements-benchmark.txt`, then `python run_research_benchmark.py`, then restart the API.
Outputs are written to `app/ml_benchmark/artifacts/research/` and served in the `research` field of `GET /v1/research/credit-benchmark/metrics`.
Do not run the older `train_credit_benchmark.py` afterwards: it overwrites `manifest.json` in a format the loader rejects.
The data is Taiwanese credit-card default data, not Indian MSME lending data.

## Production
Set `CREDENCE_ENV=production`, `CREDENCE_API_KEY` (`python -c "import secrets;print(secrets.token_urlsafe(32))"`), `CORS_ORIGINS=https://your-frontend`, `DATABASE_URL`, `BENCHMARK_DATABASE_URL`, on the host, never in Git.
Mount a persistent disk at `/data` (see `Dockerfile`). Run one process: the rate limit is held in memory.
Build the frontend with `VITE_API_URL=https://your-api npm run build`; without it the build serves synthetic demo data.
After deploying: `python smoke_test.py https://your-api`.
