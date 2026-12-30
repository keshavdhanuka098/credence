from typing import Literal
from pydantic import BaseModel, Field

class Financials(BaseModel):
    revenue: float = Field(ge=0)
    expenses: float = Field(ge=0)
    receivables: float = Field(ge=0)
    repayment: float = Field(ge=0)
    volatility: float = Field(ge=0, le=500)

class BusinessRecord(BaseModel):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    sector: str
    city: str
    years: int = Field(ge=0)
    cash: float = Field(ge=0)
    financials: Financials
    verification: float = Field(ge=0, le=1)
    anomalies: int = Field(ge=0)
    missing: list[str]

class EvidenceRow(BaseModel):
    id: str
    businessId: str
    kind: Literal["Invoice", "Payment", "Bank entry", "Tax filing"]
    date: str
    amount: float = Field(ge=0)
    counterparty: str
    source: str
    status: Literal["Verified", "Partial", "Inconsistent", "Missing"]
    confidence: float = Field(ge=0, le=1)
    linked: str | None = None
    note: str
