from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.env_group import EnvGroup
from ..models.user import User
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/env", tags=["env"])


class SaveEnvGroupRequest(BaseModel):
    name: str
    vars: list[dict]  # [{"key": "...", "value": "..."}]
    description: str | None = None


class CopyEnvGroupRequest(BaseModel):
    source_name: str
    target_name: str


@router.get("/groups")
async def list_groups(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all env groups for the current user."""
    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id).order_by(EnvGroup.name)
    )
    groups = result.scalars().all()

    # Ensure "default" group exists
    if not any(g.name == "default" for g in groups):
        default = EnvGroup(user_id=user.id, name="default", vars_json="{}",
                           description="Default environment variables")
        db.add(default)
        await db.commit()
        groups.insert(0, default)

    return {
        "code": 0,
        "data": {
            "groups": [
                {
                    "id": g.id,
                    "name": g.name,
                    "vars": _parse_vars(g.vars_json),
                    "description": g.description,
                    "created_at": g.created_at.isoformat() if g.created_at else None,
                }
                for g in groups
            ]
        },
    }


@router.get("/groups/{group_name}")
async def get_group(
    group_name: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == group_name)
    )
    g = result.scalar_one_or_none()
    if g is None:
        raise HTTPException(status_code=404, detail="Group not found")
    return {
        "code": 0,
        "data": {
            "id": g.id,
            "name": g.name,
            "vars": _parse_vars(g.vars_json),
            "description": g.description,
        },
    }


@router.post("/groups")
async def save_group(
    req: SaveEnvGroupRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create or update an env group."""
    import json

    vars_json = json.dumps({v["key"]: v["value"] for v in req.vars if v.get("key")})

    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == req.name)
    )
    g = result.scalar_one_or_none()

    if g is None:
        g = EnvGroup(user_id=user.id, name=req.name, vars_json=vars_json,
                     description=req.description)
        db.add(g)
    else:
        g.vars_json = vars_json
        if req.description is not None:
            g.description = req.description

    await db.commit()
    await db.refresh(g)
    return {"code": 0, "data": {"id": g.id, "name": g.name, "vars": _parse_vars(g.vars_json)}}


@router.delete("/groups/{group_name}")
async def delete_group(
    group_name: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if group_name == "default":
        raise HTTPException(status_code=400, detail="Cannot delete default group")
    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == group_name)
    )
    g = result.scalar_one_or_none()
    if g is None:
        raise HTTPException(status_code=404, detail="Group not found")
    await db.delete(g)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


@router.post("/groups/copy")
async def copy_group(
    req: CopyEnvGroupRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == req.source_name)
    )
    src = result.scalar_one_or_none()
    if src is None:
        raise HTTPException(status_code=404, detail="Source group not found")

    existing = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == req.target_name)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Target group already exists")

    new_group = EnvGroup(
        user_id=user.id, name=req.target_name, vars_json=src.vars_json,
        description=f"Copied from {req.source_name}",
    )
    db.add(new_group)
    await db.commit()
    await db.refresh(new_group)
    return {"code": 0, "data": {"id": new_group.id, "name": new_group.name, "vars": _parse_vars(new_group.vars_json)}}


@router.get("/vars")
async def get_env_vars(
    group_name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get env vars as flat dict for injection into containers/terminals."""
    result = await db.execute(
        select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == group_name)
    )
    g = result.scalar_one_or_none()
    if g is None:
        return {"code": 0, "data": {}}
    return {"code": 0, "data": _parse_vars(g.vars_json)}


def _parse_vars(vars_json: str) -> dict:
    import json
    try:
        return json.loads(vars_json)
    except (json.JSONDecodeError, TypeError):
        return {}
