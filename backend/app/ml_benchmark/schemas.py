from pydantic import BaseModel, ConfigDict, Field, create_model

_MONEY = dict(ge=-10_000_000, le=10_000_000)
_PAY_STATUS = dict(ge=-2, le=9)

_fields = {
    "LIMIT_BAL": (float, Field(gt=0, le=10_000_000, description="Credit limit, NT$")),
    "SEX": (int, Field(ge=1, le=2, description="Dataset code: 1 male, 2 female")),
    "EDUCATION": (int, Field(ge=0, le=6, description="Dataset code")),
    "MARRIAGE": (int, Field(ge=0, le=3, description="Dataset code")),
    "AGE": (int, Field(ge=18, le=100)),
    **{f"PAY_{i}": (int, Field(description="Repayment status code", **_PAY_STATUS)) for i in (0, 2, 3, 4, 5, 6)},
    **{f"BILL_AMT{i}": (float, Field(description="Bill statement, NT$", **_MONEY)) for i in range(1, 7)},
    **{f"PAY_AMT{i}": (float, Field(ge=0, le=10_000_000, description="Previous payment, NT$")) for i in range(1, 7)},
}
CardClient = create_model("CardClient", __config__=ConfigDict(extra="forbid", allow_inf_nan=False), **_fields)

class Status(BaseModel):
    status: str
    problems: list[str]
    warnings: list[str]
    instructions: list[str]
    model_version: str | None
    evaluation_available: bool
    dataset: str
    disclaimer: str

class Decision(BaseModel):
    threshold: float
    flagged: bool

class PredictionOut(BaseModel):
    model_config = ConfigDict(protected_namespaces=())
    id: int
    created_at: str
    inputs: dict[str, float]
    probability: float
    decisions: list[Decision]
    model_version: str
    model_sha256: str
    dataset: str
    disclaimer: str
