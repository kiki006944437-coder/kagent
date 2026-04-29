from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .api.admin import router as admin_router
from .api.agents import router as agents_router
from .api.auth import router as auth_router
from .api.containers import router as containers_router
from .api.conversation import router as conversation_router
from .api.env import router as env_router
from .api.ext import router as ext_router
from .api.repo import router as repo_router
from .api.skills import router as skills_router
from .api.stats import router as stats_router
from .api.terminal import router as terminal_router
from .api.users import router as users_router
from .init_db import init_db
from .middleware.rate_limit import RateLimitMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="K-Agent",
    version="0.0.1",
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

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"code": 5000, "message": f"Internal error: {exc}"},
    )

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(containers_router)
app.include_router(env_router)
app.include_router(ext_router)
app.include_router(repo_router)
app.include_router(skills_router)
app.include_router(agents_router)
app.include_router(admin_router)
app.include_router(stats_router)
app.include_router(conversation_router)
app.include_router(terminal_router)


@app.get("/api/health")
async def health():
    from .database import _get_engine
    try:
        engine = _get_engine()
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "disconnected"
    return {"code": 0, "message": "ok", "version": "0.0.1", "db": db_status}
