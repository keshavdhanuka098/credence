"""Settings for the public credit benchmark. Shares nothing with the MSME engine."""
import json
import os
from pathlib import Path

HERE = Path(__file__).parent
INSTALL_STEPS = json.loads((HERE / "install.json").read_text(encoding="utf-8"))["steps"]
THRESHOLDS = (0.266, 0.5)
DATASET = "UCI Default of Credit Card Clients: Taiwanese credit-card data from 2005"
DISCLAIMER = ("For research demonstration only. This model must NEVER influence Credence's Indian MSME "
              "business scores, assessments or simulations.")

def artifact_dir() -> Path:
    return Path(os.getenv("BENCHMARK_ARTIFACT_DIR", HERE / "artifacts"))

def database_url() -> str:
    return os.getenv("BENCHMARK_DATABASE_URL", "sqlite:///./benchmark.db")

def msme_database_url() -> str:
    return os.getenv("DATABASE_URL", "sqlite:///./credence.db")
