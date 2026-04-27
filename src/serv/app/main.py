from fastapi import FastAPI

from .api.agents import router as agents_router
from .api.auth import router as auth_router
from .api.containers import router as containers_router
from .api.users import router as users_router

app = FastAPI(title="Stock Agent", version="0.0.1")

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(containers_router)
app.include_router(agents_router)


@app.get("/api/health")
async def health():
    return {"code": 0, "message": "ok"}
