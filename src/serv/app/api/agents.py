from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..drivers.registry import list_drivers
from ..models.user import User
from ..services.agent_service import (
    config_to_response,
    get_or_create_config,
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
        drivers.append(
            {
                "name": d.name,
                "label": d.label,
                "available": d.available,
                "env_vars": [e.key for e in d.env_template()],
            }
        )
    return {"code": 0, "data": {"drivers": drivers}}


@router.get("/users/me/agent-config")
async def get_agent_config(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    config = await get_or_create_config(db, user.id)
    return {"code": 0, "data": config_to_response(config)}


@router.put("/users/me/agent-config")
async def put_agent_config(
    req: UpdateAgentConfigRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = {k: v for k, v in req.model_dump().items() if v is not None}
    config = await update_config(db, user.id, data)
    return {"code": 0, "data": config_to_response(config)}
