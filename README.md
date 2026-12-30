# Credence

Credit intelligence prototype for Indian MSMEs, with a separate research benchmark.

## Read this first: what is and isn't validated

| | MSME intelligence engine | Research Lab benchmark |
|---|---|---|
| Data | Synthetic businesses | UCI: Taiwanese credit-card holders, 2005 |
| Method | Hand-weighted rule engine | Trained ML models |
| Metrics | None: no labelled MSME data | Held-out test metrics |
| Valid for lending decisions | **No** | **No** |

Benchmark results are **not real-world lending validation**. They say nothing about accuracy for Indian MSMEs, today's economy or any lender's portfolio. Validation would need labelled MSME repayment outcomes, out-of-time testing, fairness and calibration review, and regulatory assessment.

## Screenshots
Captured from a local build of this code. All businesses shown are synthetic.

| Overview | Credit intelligence |
|---|---|
| ![Overview](docs/screenshots/overview.png) | ![Credit](docs/screenshots/credit.png) |
| **Transaction graph** | **Research Lab** |
| ![Graph](docs/screenshots/graph.png) | ![Benchmark](docs/screenshots/benchmark.png) |

![Benchmark prediction](docs/screenshots/prediction.png)

## Architecture
```mermaid
flowchart LR
  U[Browser: React app in frontend/] -->|HTTPS + shared key| G[Rate limit, auth, CORS]
  subgraph API[FastAPI in backend/]
    G --> M[MSME routes: rule engine]
    G --> R[Research Lab routes]
  end
  M --> DB1[(credence.db)]
  R --> DB2[(benchmark.db)]
  R --> A[Model artifacts]
```

## Data flow: benchmark
```mermaid
flowchart LR
  D[UCI .xls] --> P[run_research_benchmark.py]
  P --> TR[Train 70%] --> F[Fit 3 models]
  P --> VA[Validation 15%] --> T[Choose thresholds]
  F --> T --> TE[Score test 15%]
  TE --> J[results.json, CSV, joblib] --> E[GET /metrics] --> UI[Research Lab]
  J --> V[verify_research.py]
```

## Install and run
Needs Node 20.19+ or 22.12+ and Python 3.12. Without a backend, the frontend uses built-in synthetic data.

```bash
# Terminal 1
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-research.lock
python run_research_benchmark.py
python -m uvicorn app.main:app --port 8000

# Terminal 2
cd frontend
npm ci
VITE_API_URL=http://localhost:8000 npm run dev
# PowerShell: $env:VITE_API_URL="http://localhost:8000"; npm run dev
```
Open http://localhost:5173. Tests: `python -m pytest` in `backend/`.

## Deploy
1. **Backend:** build `backend/Dockerfile` (it trains the models). Mount a persistent disk at `/data`. Run one instance.
2. **Set on the host:**

| Variable | Value |
|---|---|
| `CREDENCE_API_KEY` | 24+ random characters |
| `CORS_ORIGINS` | exact frontend origin, `https://…` |
| `FORWARDED_ALLOW_IPS` | your host's proxy address |
| `RATE_LIMIT_PER_MINUTE` | optional, default 300 |
| `CREDENCE_PUBLIC_DEMO` | `true` lets visitors use the site without the key (synthetic and public data only) |

The Dockerfile already sets `CREDENCE_ENV=production`, `DATABASE_URL` and `BENCHMARK_DATABASE_URL`.

3. **Frontend:** root directory `frontend`, command `npm ci && npm run build`, output `dist`, with `VITE_API_URL=https://your-api` at build time.
4. **Check:** `CREDENCE_API_KEY=… python backend/smoke_test.py https://your-api`

## API
All routes except `/health` need `Authorization: Bearer <key>` when a key is set. With `CREDENCE_PUBLIC_DEMO=true`, reads, `/v1/calculate`, `/v1/path` and benchmark predictions are open; saved records, new assessments and simulations still need the key. Errors: 401 key, 413 body too large, 422 invalid input, 429 rate limit, 503 model unavailable.

| Method | Path | Returns |
|---|---|---|
| GET | `/health` | Service status |
| GET | `/v1/businesses`, `/v1/businesses/{bid}` | Business profiles |
| GET | `/v1/businesses/{bid}/{evidence,transactions,verification,cashflow}` | Records and analysis |
| GET | `/v1/graph`, `/v1/fraud/alerts` | Transaction graph, flags |
| GET | `/v1/portfolio/assessments`, `/v1/portfolio/trends` | Portfolio views |
| POST, GET | `/v1/assessments/{bid}`, `/v1/assessments/{rid}` | Create, read assessment |
| POST, GET | `/v1/simulations`, `/v1/simulations/{rid}` | Create, read simulation |
| POST | `/v1/calculate`, `/v1/path` | Recalculated score, path to trust |
| GET | `/v1/models/current` | `NOT_TRAINED` for MSME |
| GET | `/v1/models/current/metrics` | Always 404: no MSME metrics exist |
| GET | `/v1/research/credit-benchmark/{status,metrics,thresholds,curves}` | Benchmark state and results (`research` field in `/metrics`) |
| POST, GET | `/v1/research/credit-benchmark/predictions`, `…/predictions/{rid}` | Score and read a record |

## Limitations
- MSME data is synthetic and scores come from a hand-weighted scorecard.
- One shared access key: no user accounts, roles or audit trail.
- In-memory rate limit and SQLite: suited to a single instance.
- Benchmark: one split and seed, no hyperparameter search, confidence intervals or fairness assessment.
- Docker build and hosted deployment have not been tested.

Details: [reproducibility record](backend/REPRODUCIBILITY.md), [backend notes](backend/README.md).
