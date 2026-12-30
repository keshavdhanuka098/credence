import logging
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from . import security
from .ml_benchmark.router import router as benchmark_router
from .database import Business, Entity, Evidence, Result, Series, Session, Transaction
from .schemas import BusinessRecord, EvidenceRow
from .seed.seed_data import seed
from .services import analysis, engines, path

@asynccontextmanager
async def lifespan(_):
    seed()
    yield

app = FastAPI(title="Credence API (synthetic demo data)", lifespan=lifespan, debug=False,
              **({"docs_url": None, "redoc_url": None, "openapi_url": None} if security.PRODUCTION else {}))
app.add_middleware(security.BodyLimit)  # innermost: auth and rate limit run first
app.middleware("http")(security.guard)  # added before CORS so that CORS wraps it
app.add_middleware(CORSMiddleware, allow_origins=security.ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])

app.include_router(benchmark_router)

log = logging.getLogger("credence")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

@app.middleware("http")
async def log_requests(request, call_next):
    response = await call_next(request)
    log.info("%s %s %s", request.method, request.url.path, response.status_code)
    return response

class Money(BaseModel):
    revenue: float = Field(ge=0)
    expenses: float = Field(ge=0)
    receivables: float = Field(ge=0)
    repayment: float = Field(ge=0)
    volatility: float = Field(ge=0, le=500)

class Thresholds(BaseModel):
    low: float = Field(660, ge=300, le=900)
    high: float = Field(585, ge=300, le=900)

class Calculation(BaseModel):
    business_id: str
    financials: Money
    cash: float
    thresholds: Thresholds = Thresholds()

class PathRequest(BaseModel):
    business_id: str
    thresholds: Thresholds = Thresholds()

class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid")
    business_id: str
    revenue_cut: float = Field(0, ge=0, le=1)
    expense_increase: float = Field(0, ge=0, le=2)
    delay: int = Field(0, ge=0, le=12)
    cash_cut: float = Field(0, ge=0, le=1)
    debt_increase: float = Field(0, ge=0, le=2)

def rows(model, *where):
    with Session() as s:
        return [r.data for r in s.scalars(select(model).where(*where).order_by(model.id))]

def business_or_404(bid):
    found = rows(Business, Business.id == bid)
    if not found:
        raise HTTPException(404, "Business not found")
    return found[0]

def save(kind, bid, data):
    with Session.begin() as s:
        r = Result(kind=kind, business_id=bid, data=data)
        s.add(r)
        s.flush()
        return {"id": r.id, "business_id": bid, "created_at": r.created_at, **data}

def stored(kind, rid):
    with Session() as s:
        r = s.get(Result, rid)
        if not r or r.kind != kind:
            raise HTTPException(404, f"{kind.title()} not found")
        return {"id": r.id, "business_id": r.business_id, "created_at": r.created_at, **r.data}

@app.get("/health")
def health():
    return {"status": "ok", "data": "synthetic"}

@app.get("/v1/businesses", response_model=list[BusinessRecord])
def businesses(sector: str | None = None, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=100)):
    return [b for b in rows(Business) if not sector or b["sector"] == sector][offset:offset + limit]

@app.get("/v1/businesses/{bid}", response_model=BusinessRecord)
def business(bid: str):
    return business_or_404(bid)

@app.get("/v1/businesses/{bid}/evidence", response_model=list[EvidenceRow], response_model_exclude_none=True)
def evidence(bid: str, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500)):
    business_or_404(bid)
    return rows(Evidence, Evidence.business_id == bid)[offset:offset + limit]

@app.get("/v1/businesses/{bid}/transactions")
def transactions(bid: str, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500)):
    business_or_404(bid)
    return rows(Transaction, (Transaction.source == bid) | (Transaction.target == bid))[offset:offset + limit]

@app.get("/v1/graph")
def graph():
    return engines.graph(rows(Entity), rows(Transaction))

@app.post("/v1/assessments/{bid}", status_code=201)
def create_assessment(bid: str):
    return save("assessment", bid, engines.assess(business_or_404(bid)))

@app.get("/v1/assessments/{rid}")
def assessment(rid: int):
    return stored("assessment", rid)

@app.post("/v1/simulations", status_code=201)
def create_simulation(body: Scenario):
    b = business_or_404(body.business_id)
    args = body.model_dump(exclude={"business_id"})
    return save("simulation", body.business_id, {"inputs": args, "baseline": engines.simulate(b), "scenario": engines.simulate(b, **args)})

@app.get("/v1/simulations/{rid}")
def simulation(rid: int):
    return stored("simulation", rid)

@app.get("/v1/fraud/alerts")
def alerts(type: str | None = None, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500)):
    found = [{"type": "flagged_flow", "reference": t["id"], "reason": t["flag"]} for t in rows(Transaction) if t.get("flag")]
    found += [{"type": p["type"], "reference": ",".join(p["transactions"]), "reason": p["explanation"]} for p in engines.graph(rows(Entity), rows(Transaction))["patterns"]]
    for b in rows(Business):
        found += [{"type": "evidence", "reference": f["evidence_id"], "reason": f["reason"]} for f in analysis.verify(b, rows(Evidence, Evidence.business_id == b["id"])) if f["status"] in ("Inconsistent", "Duplicate")]
    return [a for a in found if not type or a["type"] == type][offset:offset + limit]

@app.get("/v1/businesses/{bid}/verification")
def verification(bid: str):
    return analysis.verify(business_or_404(bid), rows(Evidence, Evidence.business_id == bid))

@app.get("/v1/businesses/{bid}/cashflow")
def cashflow(bid: str):
    return analysis.cashflow(business_or_404(bid), rows(Evidence, Evidence.business_id == bid))

@app.post("/v1/calculate")
def calculate(body: Calculation):
    b = {**business_or_404(body.business_id), "financials": body.financials.model_dump(), "cash": body.cash}
    return {"assessment": analysis.assessment_view(b, body.thresholds.low, body.thresholds.high), "liquidity": analysis.liquidity(b)}

@app.post("/v1/path")
def path_to_trust(body: PathRequest):
    return path.trust_path(business_or_404(body.business_id), body.thresholds.low, body.thresholds.high)

@app.get("/v1/portfolio/assessments")
def portfolio():
    items = [{"id": b["id"], "assessment": analysis.assessment_view(b, 660, 585), "liquidity": analysis.liquidity(b)} for b in rows(Business)]
    scores = [i["assessment"]["score"] for i in items]
    bands = [i["assessment"]["band"] for i in items]
    return {"summary": {"count": len(items), "average_score": sum(scores) / len(scores) if scores else None, "bands": {n: bands.count(n) for n in ("Low", "Moderate", "High")}}, "items": items}

@app.get("/v1/portfolio/trends")
def trends():
    return {**{r["name"]: r["points"] for r in rows(Series)}, "source": "synthetic_demo_seed"}

@app.get("/v1/models/current")
def model():
    return {"status": "baseline_rule_engine", "trained_model": "NOT_TRAINED"}

@app.get("/v1/models/current/metrics")
def metrics():
    raise HTTPException(404, "NOT_TRAINED: no labelled MSME data, so there are no metrics.")
