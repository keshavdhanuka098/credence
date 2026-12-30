import os
from datetime import datetime, timezone
from sqlalchemy import JSON, ForeignKey, create_engine, event, select, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///./credence.db"))
Session = sessionmaker(engine)
if engine.dialect.name == "sqlite":
    event.listen(engine, "connect", lambda c, _: c.execute("PRAGMA foreign_keys=ON"))
now = lambda: datetime.now(timezone.utc).isoformat()

class Base(DeclarativeBase):
    pass

class Business(Base):
    __tablename__ = "businesses"
    id: Mapped[str] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)

class Evidence(Base):
    __tablename__ = "evidence"
    id: Mapped[str] = mapped_column(primary_key=True)
    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"), index=True)
    data: Mapped[dict] = mapped_column(JSON)

class Entity(Base):
    __tablename__ = "entities"
    id: Mapped[str] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)

class Transaction(Base):
    """90-day aggregated flow between two entities."""
    __tablename__ = "transactions"
    id: Mapped[str] = mapped_column(primary_key=True)
    source: Mapped[str] = mapped_column(ForeignKey("entities.id"), index=True)
    target: Mapped[str] = mapped_column(ForeignKey("entities.id"), index=True)
    data: Mapped[dict] = mapped_column(JSON)

class Result(Base):
    """Stored assessments and simulations."""
    __tablename__ = "results"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(index=True)
    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"), index=True)
    created_at: Mapped[str] = mapped_column(default=now)
    data: Mapped[dict] = mapped_column(JSON)

class Series(Base):
    __tablename__ = "series"
    id: Mapped[str] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)

class SchemaVersion(Base):
    __tablename__ = "schema_version"
    version: Mapped[int] = mapped_column(primary_key=True)

MIGRATIONS = {
    1: "CREATE INDEX IF NOT EXISTS ix_results_business_kind ON results (business_id, kind)",
    2: "DELETE FROM results WHERE kind = 'assessment'",
}

def migrate():
    Base.metadata.create_all(engine)
    with Session.begin() as s:
        done = set(s.scalars(select(SchemaVersion.version)))
        for version, sql in MIGRATIONS.items():
            if version not in done:
                s.execute(text(sql))
                s.add(SchemaVersion(version=version))
