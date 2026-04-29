from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..drivers.registry import list_drivers
from ..models.user import User
from ..services.agent_service import (
    config_to_response,
    delete_config,
    get_config,
    get_or_create_config,
    list_user_configs,
    update_config,
)
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api", tags=["agents"])


class UpdateAgentConfigRequest(BaseModel):
    driver: str | None = None
    base_url: str | None = None
    auth_token: str | None = None
    model: str | None = None
    opus_model: str | None = None
    sonnet_model: str | None = None
    haiku_model: str | None = None
    subagent_model: str | None = None
    effort_level: str | None = None
    compress_threshold: int | None = None


@router.get("/agents/drivers")
async def list_agent_drivers():
    drivers = []
    for d in list_drivers():
        drivers.append({
            "name": d.name, "label": d.label, "available": d.available,
            "env_vars": [e.key for e in d.env_template()],
        })
    return {"code": 0, "data": {"drivers": drivers}}


# ── Multi-config CRUD ──────────────────────────────────────────────────


@router.get("/users/me/agent-configs")
async def list_agent_configs(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all agent configs for the current user."""
    configs = await list_user_configs(db, user.id)
    # Ensure default exists
    if not any(c.name == "default" for c in configs):
        default = await get_or_create_config(db, user.id, "default")
        configs.insert(0, default)
    return {"code": 0, "data": {"configs": [config_to_response(c) for c in configs]}}


@router.delete("/users/me/agent-configs/{name}")
async def delete_agent_config(
    name: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        await delete_config(db, user.id, name)
        return {"code": 0, "message": "Deleted"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── Single config (backward compat) ────────────────────────────────────


@router.get("/users/me/agent-config")
async def get_agent_config(
    name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    config = await get_or_create_config(db, user.id, name)
    return {"code": 0, "data": config_to_response(config)}


@router.put("/users/me/agent-config")
async def put_agent_config(
    req: UpdateAgentConfigRequest,
    name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = {k: v for k, v in req.model_dump().items() if v is not None}
    config = await update_config(db, user.id, data, name)
    return {"code": 0, "data": config_to_response(config)}


@router.post("/users/me/agent-configs")
async def create_agent_config(
    name: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = await get_config(db, user.id, name)
    if existing:
        raise HTTPException(status_code=400, detail="Config with this name already exists")
    config = await get_or_create_config(db, user.id, name)
    return {"code": 0, "data": config_to_response(config)}


@router.post("/users/me/agent-config/test")
async def test_agent_config(
    name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Test the agent config by calling the API with a simple prompt."""
    config = await get_config(db, user.id, name)
    if config is None:
        raise HTTPException(status_code=404, detail="Config not found")

    from ..services.agent_service import config_to_env

    env_vars = config_to_env(config)
    base_url = env_vars.get("ANTHROPIC_BASE_URL", "https://api.deepseek.com/anthropic")
    auth_token = env_vars.get("ANTHROPIC_AUTH_TOKEN", "")
    model = env_vars.get("ANTHROPIC_MODEL", "claude-3")

    if not auth_token:
        return {"code": 1, "data": {"ok": False, "message": "No auth token configured"}}

    import httpx
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{base_url}/v1/messages",
                headers={
                    "x-api-key": auth_token,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": model,
                    "max_tokens": 50,
                    "messages": [{"role": "user", "content": "Reply with just: OK"}],
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                content = data.get("content", [{}])[0].get("text", "")
                return {"code": 0, "data": {"ok": True, "message": f"API OK — {content[:100]}"}}
            else:
                return {"code": 1, "data": {"ok": False, "message": f"HTTP {resp.status_code}: {resp.text[:200]}"}}
    except Exception as e:
        return {"code": 1, "data": {"ok": False, "message": f"Connection error: {str(e)[:200]}"}}
