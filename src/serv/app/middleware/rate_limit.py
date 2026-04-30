import asyncio
import time
from collections import defaultdict

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

# Per-IP rate limit: max requests per window_seconds
RATE_LIMIT_MAX = 120  # requests
RATE_LIMIT_WINDOW = 60  # seconds
_rate_store: dict[str, list[float]] = defaultdict(list)
_rate_lock = asyncio.Lock()


def _clean_old(ip: str, now: float) -> None:
    cutoff = now - RATE_LIMIT_WINDOW
    _rate_store[ip] = [t for t in _rate_store[ip] if t > cutoff]
    if not _rate_store[ip]:
        del _rate_store[ip]


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path in ("/api/health", "/ws/terminal", "/ws/notifications"):
            return await call_next(request)

        ip = request.client.host if request.client else "unknown"
        now = time.time()

        async with _rate_lock:
            _clean_old(ip, now)

            remaining = max(0, RATE_LIMIT_MAX - len(_rate_store[ip]))
            if remaining <= 0:
                from fastapi.responses import JSONResponse

                resp = JSONResponse(
                    status_code=429,
                    content={"code": 429, "message": "Too many requests. Slow down."},
                )
                resp.headers["X-RateLimit-Limit"] = str(RATE_LIMIT_MAX)
                resp.headers["X-RateLimit-Remaining"] = "0"
                resp.headers["Retry-After"] = str(RATE_LIMIT_WINDOW)
                return resp

            _rate_store[ip].append(now)

        return await call_next(request)
