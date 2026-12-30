"""Shared-key auth, per-IP rate limit (single process) and safe errors."""
import hmac, logging, os, re, time
from collections import defaultdict, deque
from fastapi.responses import JSONResponse

PRODUCTION = os.getenv("CREDENCE_ENV") == "production"
API_KEY = os.getenv("CREDENCE_API_KEY", "")
ORIGINS = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "" if PRODUCTION else "http://localhost:5173").split(",") if o.strip()]
LIMIT = int(os.getenv("RATE_LIMIT_PER_MINUTE", "300"))
PUBLIC_DEMO = os.getenv("CREDENCE_PUBLIC_DEMO") == "true"
_SAVED_RECORD = re.compile(r"/(assessments|simulations|predictions)/\d+/?$")
_PUBLIC_POSTS = {"/v1/calculate", "/v1/path", "/v1/research/credit-benchmark/predictions"}
_hits: dict[str, deque] = defaultdict(deque)

if PRODUCTION:
    missing = [n for n in ("DATABASE_URL", "BENCHMARK_DATABASE_URL") if not os.getenv(n)]
    if len(API_KEY) < 24: missing.append("CREDENCE_API_KEY (24+ characters)")
    if not ORIGINS or "*" in ORIGINS: missing.append("CORS_ORIGINS (exact frontend origin)")
    if missing: raise RuntimeError("Production configuration missing: " + ", ".join(missing))

MAX_BODY = 65536

class BodyLimit:
    """Counts the bytes that arrive, so chunked requests with no Content-Length are limited too."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        messages, size, more = [], 0, True
        while more:
            message = await receive()
            messages.append(message)
            size += len(message.get("body", b""))
            if size > MAX_BODY:
                return await JSONResponse({"detail": "Request body too large"}, 413)(scope, receive, send)
            more = message.get("more_body", False)

        async def replay():
            return messages.pop(0) if messages else await receive()

        await self.app(scope, replay, send)

def open_to_visitors(method: str, path: str) -> bool:
    """What a public demo serves without the key. Saved records stay private: their ids are guessable."""
    if not PUBLIC_DEMO:
        return False
    if method == "GET":
        return not _SAVED_RECORD.search(path)
    return method == "POST" and path in _PUBLIC_POSTS

async def guard(request, call_next):
    if request.method != "OPTIONS" and request.url.path != "/health":
        now, q = time.monotonic(), _hits[request.client.host if request.client else "?"]
        while q and now - q[0] > 60: q.popleft()
        if len(q) >= LIMIT:
            return JSONResponse({"detail": "Too many requests"}, 429, {"Retry-After": "60"})
        q.append(now)
        if API_KEY and not open_to_visitors(request.method, request.url.path) and not hmac.compare_digest(request.headers.get("authorization", "").encode(), f"Bearer {API_KEY}".encode()):
            return JSONResponse({"detail": "Missing or invalid access key"}, 401)
    try:
        return await call_next(request)
    except Exception:
        logging.getLogger("credence").exception("Unhandled error")
        return JSONResponse({"detail": "Internal server error"}, 500)
