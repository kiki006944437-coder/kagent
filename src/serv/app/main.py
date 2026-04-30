from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .api.activity import router as activity_router
from .api.admin import router as admin_router
from .api.agents import router as agents_router
from .api.auth import router as auth_router
from .api.containers import router as containers_router
from .api.conversation import router as conversation_router
from .api.env import router as env_router
from .api.ext import router as ext_router
from .api.notifications import router as notif_router
from .api.oauth import router as oauth_router
from .api.repo import router as repo_router
from .api.skills import router as skills_router
from .api.snippets import router as snippets_router
from .api.stats import router as stats_router
from .api.terminal import router as terminal_router
from .api.users import router as users_router
from .init_db import init_db
from .middleware.rate_limit import RateLimitMiddleware


async def _scheduler_loop():
    """Background task: check worker schedules every 60s and start/stop as needed."""
    import asyncio as _asyncio
    while True:
        await _asyncio.sleep(60)
        try:
            from datetime import datetime as _dt

            from sqlalchemy import select as _sel

            from .database import _get_sessionmaker
            from .models.container import Container
            from .services.container_service import start_container, stop_container

            now = _dt.now()
            current_time = now.strftime("%H:%M")
            current_day = str(now.weekday())  # 0=Mon..6=Sun

            sm = _get_sessionmaker()
            async with sm() as db:
                result = await db.execute(
                    _sel(Container).where(Container.schedule_enabled.is_(True))
                )
                for c in result.scalars().all():
                    # Check if today is a scheduled day
                    if c.schedule_days and current_day not in (c.schedule_days or "").split(","):
                        continue

                    try:
                        if c.schedule_start == current_time and c.status == "stopped":
                            await start_container(db, c.id)
                        elif c.schedule_stop == current_time and c.status == "running":
                            await stop_container(db, c.id)
                    except Exception:
                        pass
        except Exception:
            pass


async def _rate_limit_cleanup():
    """Periodically clean old rate limit entries to prevent table bloat."""
    import asyncio as _asyncio
    import time as _tm
    while True:
        await _asyncio.sleep(300)
        try:
            from sqlalchemy import text

            from .database import _get_sessionmaker
            sm = _get_sessionmaker()
            async with sm() as db:
                await db.execute(
                    text("DELETE FROM rate_limits WHERE timestamp < :cutoff"),
                    {"cutoff": _tm.time() - 600},
                )
                await db.commit()
        except Exception:
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    import asyncio as _asyncio
    task = _asyncio.create_task(_scheduler_loop())
    cleanup_task = _asyncio.create_task(_rate_limit_cleanup())
    yield
    task.cancel()
    cleanup_task.cancel()


app = FastAPI(
    title="K-Agent",
    version="0.9.2",
    description="Multi-tenant cloud agent platform — isolated Claude Code environments per user",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate limit
app.add_middleware(RateLimitMiddleware)


# Security headers
@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

# Global exception handler — hide internal details in production
import os as _os_exc

_IS_PROD = _os_exc.environ.get("ENV", "").lower() == "production"


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "code": 5000,
            "message": "Internal server error" if _IS_PROD else f"Internal error: {exc}",
        },
    )

app.include_router(activity_router)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(containers_router)
app.include_router(env_router)
app.include_router(ext_router)
app.include_router(repo_router)
app.include_router(snippets_router)
app.include_router(skills_router)
app.include_router(agents_router)
app.include_router(admin_router)
app.include_router(stats_router)
app.include_router(conversation_router)
app.include_router(notif_router)
app.include_router(oauth_router)
app.include_router(terminal_router)


import subprocess as _subprocess
import time as _time

_start_time = _time.time()
_request_count = 0

def _get_version() -> str:
    """Get version from git tag or fallback to hardcoded."""
    try:
        result = _subprocess.run(
            ["git", "describe", "--tags", "--abbrev=0"],
            capture_output=True, text=True, timeout=5,
        )
        if result.returncode == 0 and result.stdout.strip():
            return result.stdout.strip().lstrip("v")
    except Exception:
        pass
    return "0.9.2"


@app.middleware("http")
async def count_requests(request: Request, call_next):
    global _request_count
    _request_count += 1
    response = await call_next(request)
    return response


@app.get("/api/health")
async def health():
    from sqlalchemy import func as _func
    from sqlalchemy import select as _sel

    from .database import _get_engine, _get_sessionmaker

    db_status = "connected"
    worker_count = 0
    try:
        engine = _get_engine()
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        sm = _get_sessionmaker()
        async with sm() as db:
            from .models.container import Container
            result = await db.execute(_sel(_func.count()).select_from(Container).where(Container.status == "running"))
            worker_count = result.scalar() or 0
    except Exception:
        db_status = "disconnected"

    uptime_seconds = int(_time.time() - _start_time)
    uptime_str = f"{uptime_seconds // 3600}h {(uptime_seconds % 3600) // 60}m"

    return {
        "code": 0, "message": "ok", "version": _get_version(),
        "db": db_status, "workers_running": worker_count,
        "uptime": uptime_str, "requests": _request_count,
    }


# ── Production mode: serve built frontend ─────────────────────────────

import os as _os

from fastapi.staticfiles import StaticFiles

_WEB_DIST = _os.path.join(_os.path.dirname(__file__), "..", "..", "web", "dist")
_WEB_DIST = _os.path.abspath(_WEB_DIST)
# Fallback: check relative to CWD
if not _os.path.isdir(_WEB_DIST):
    _WEB_DIST = _os.path.abspath("src/web/dist")

if _os.path.isdir(_WEB_DIST):
    app.mount("/assets", StaticFiles(directory=_os.path.join(_WEB_DIST, "assets")), name="assets")

    @app.get("/manifest.json")
    async def manifest():
        from fastapi.responses import FileResponse
        return FileResponse(_os.path.join(_WEB_DIST, "manifest.json"))

    # SPA fallback: serve index.html for all non-API routes
    from fastapi import Request as _Request
    from fastapi.responses import FileResponse as _FileResponse

    @app.get("/{full_path:path}")
    async def spa_fallback(full_path: str, request: _Request):
        """Serve index.html for SPA client-side routing."""
        path = _os.path.join(_WEB_DIST, full_path) if full_path else _os.path.join(_WEB_DIST, "index.html")
        if _os.path.isfile(path) and not full_path.startswith("api/"):
            return _FileResponse(path)
        return _FileResponse(_os.path.join(_WEB_DIST, "index.html"))
