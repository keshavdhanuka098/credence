"""Benchmark records live in their own database, with their own metadata."""
from datetime import datetime, timezone
from functools import lru_cache

from sqlalchemy import JSON, create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from . import config

class Base(DeclarativeBase):
    pass

class Prediction(Base):
    __tablename__ = "benchmark_predictions"
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[str] = mapped_column(default=lambda: datetime.now(timezone.utc).isoformat())
    data: Mapped[dict] = mapped_column(JSON)

def _identity(url: str) -> str:
    u = make_url(url)
    if u.drivername.startswith("sqlite") and u.database:
        from pathlib import Path
        return str(Path(u.database).resolve())
    return f"{u.host}:{u.port}/{u.database}"

@lru_cache
def _sessions(url: str):
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    return sessionmaker(engine)

def sessions():
    url = config.database_url()
    if _identity(url) == _identity(config.msme_database_url()):
        raise RuntimeError("BENCHMARK_DATABASE_URL must not point at the MSME database")
    return _sessions(url)

def save(data: dict) -> dict:
    with sessions().begin() as s:
        row = Prediction(data=data)
        s.add(row)
        s.flush()
        return {"id": row.id, "created_at": row.created_at, **data}

def get(rid: int) -> dict | None:
    with sessions()() as s:
        row = s.get(Prediction, rid)
        return {"id": row.id, "created_at": row.created_at, **row.data} if row else None
