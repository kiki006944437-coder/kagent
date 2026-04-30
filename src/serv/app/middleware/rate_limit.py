"""Rate limit middleware — DB-backed for multi-worker support."""

import time

from fastapi import Request
from sqlalchemy import text
from starlette.middleware.base import BaseHTTPMiddleware

from ..database import _get_sessionmaker

RATE_LIMIT_MAX = 120  # requests per window
RATE_LIMIT_WINDOW = 60  # seconds

# In-memory fallback for fast read (updated from DB on cache miss)
_cache: dict[str, int] = {}
_cache_time: dict[str, float] = {}


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if request.url.path in ("/api/health", "/ws/terminal", "/ws/notifications"):
            return await call_next(request)

        ip = request.client.host if request.client else "unknown"
        now = time.time()

        # Fast path: check in-memory cache
        if ip in _cache and _cache_time.get(ip, 0) > now - 1:
            if _cache[ip] >= RATE_LIMIT_MAX:
                return _rate_limited_response()
            _cache[ip] += 1
            return await call_next(request)

        # DB path: clean old + count + insert
        try:
            sm = _get_sessionmaker()
            async with sm() as db:
                cutoff = now - RATE_LIMIT_WINDOW
                await db.execute(text("DELETE FROM rate_limits WHERE timestamp < :cutoff"), {"cutoff": cutoff})

                result = await db.execute(
                    text("SELECT COUNT(*) FROM rate_limits WHERE ip = :ip"),
                    {"ip": ip},
                )
                count = result.scalar() or 0

                if count >= RATE_LIMIT_MAX:
                    _cache[ip] = count
                    _cache_time[ip] = now
                    return _rate_limited_response()

                await db.execute(
                    text("INSERT INTO rate_limits (ip, timestamp) VALUES (:ip, :ts)"),
                    {"ip": ip, "ts": now},
                )
                await db.commit()

                _cache[ip] = count + 1
                _cache_time[ip] = now
        except Exception:
            # DB unavailable — fall through (don't block traffic)
            pass

        return await call_next(request)


def _rate_limited_response():
    from fastapi.responses import JSONResponse

    resp = JSONResponse(
        status_code=429,
        content={"code": 429, "message": "Too many requests. Slow down."},
    )
    resp.headers["X-RateLimit-Limit"] = str(RATE_LIMIT_MAX)
    resp.headers["X-RateLimit-Remaining"] = "0"
    resp.headers["Retry-After"] = str(RATE_LIMIT_WINDOW)
    return resp
