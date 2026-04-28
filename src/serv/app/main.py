from contextlib import asynccontextmanager

from fastapi import FastAPI

from .api.admin import router as admin_router
from .api.agents import router as agents_router
from .api.auth import router as auth_router
from .api.containers import router as containers_router
from .api.conversation import router as conversation_router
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
    title="Stock Agent",
    version="0.0.1",
    description="Multi-tenant cloud agent platform — isolated Claude Code environments per user",
    lifespan=lifespan,
)
app.add_middleware(RateLimitMiddleware)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(containers_router)
app.include_router(agents_router)
app.include_router(admin_router)
app.include_router(stats_router)
app.include_router(conversation_router)
app.include_router(terminal_router)


@app.get("/api/health")
async def health():
    return {"code": 0, "message": "ok"}
