FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1
WORKDIR /app
COPY requirements.txt requirements-research.lock ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-research.lock
COPY . .
# Artifacts are trained at build time, so they match the installed library versions.
RUN python run_research_benchmark.py
ENV CREDENCE_ENV=production DATABASE_URL=sqlite:////data/credence.db BENCHMARK_DATABASE_URL=sqlite:////data/benchmark.db
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers"]
