import json as _json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.published import PublishedItem
from ..models.user import User
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/ext", tags=["ext"])


class PublishRequest(BaseModel):
    item_type: str  # skill | agent_config | env
    name: str       # source name in user's account
    title: str
    description: str | None = None


class ImportRequest(BaseModel):
    published_id: str


@router.get("/list")
async def list_published(
    item_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all published items, optionally filtered by type. Supports pagination."""
    query = select(PublishedItem).order_by(PublishedItem.created_at.desc())
    if item_type:
        query = query.where(PublishedItem.item_type == item_type)

    result = await db.execute(query.limit(limit).offset(offset))
    items = result.scalars().all()
    return {
        "code": 0,
        "data": {
            "items": [{
                "id": i.id, "user_id": i.user_id, "username": i.username, "item_type": i.item_type,
                "name": i.name, "title": i.title, "description": i.description,
                "created_at": i.created_at.isoformat() if i.created_at else None,
            } for i in items],
        },
    }


@router.post("/publish")
async def publish_item(
    req: PublishRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Publish a skill, agent config, or env group to the public registry."""
    if req.item_type not in ("skill", "agent_config", "env"):
        raise HTTPException(status_code=400, detail="item_type must be skill, agent_config, or env")

    # Fetch the source data from user's account
    data = {}
    if req.item_type == "skill":
        from ..models.skill import SkillGroup
        result = await db.execute(
            select(SkillGroup).where(
                SkillGroup.user_id == user.id, SkillGroup.name == req.name,
            )
        )
        sg = result.scalar_one_or_none()
        if sg is None:
            raise HTTPException(status_code=404, detail="Skill group not found")
        data = {"skill_ids": _json.loads(sg.skill_ids), "description": sg.description}

    elif req.item_type == "agent_config":
        from ..models.agent_config import AgentConfig
        result = await db.execute(
            select(AgentConfig).where(
                AgentConfig.user_id == user.id, AgentConfig.name == req.name,
            )
        )
        cfg = result.scalar_one_or_none()
        if cfg is None:
            raise HTTPException(status_code=404, detail="Agent config not found")
        # Sanitize: strip auth_token
        data = {
            "driver": cfg.driver, "base_url": cfg.base_url,
            "model": cfg.model, "opus_model": cfg.opus_model,
            "sonnet_model": cfg.sonnet_model, "haiku_model": cfg.haiku_model,
            "subagent_model": cfg.subagent_model, "effort_level": cfg.effort_level,
            "compress_threshold": cfg.compress_threshold,
            # auth_token is intentionally omitted
        }

    elif req.item_type == "env":
        from ..models.env_group import EnvGroup
        result = await db.execute(
            select(EnvGroup).where(
                EnvGroup.user_id == user.id, EnvGroup.name == req.name,
            )
        )
        eg = result.scalar_one_or_none()
        if eg is None:
            raise HTTPException(status_code=404, detail="Env group not found")
        # Sanitize: mask values for env vars starting with SECRET/TOKEN/KEY/PASS
        vars_dict = _json.loads(eg.vars_json) if eg.vars_json else {}
        masked = {}
        for k, v in vars_dict.items():
            if any(k.upper().startswith(p) for p in ("SECRET", "TOKEN", "KEY", "PASS", "AUTH")):
                masked[k] = "***MASKED***"
            else:
                masked[k] = v
        data = {"vars": masked, "description": eg.description}

    # Check for duplicate
    existing = await db.execute(
        select(PublishedItem).where(
            PublishedItem.user_id == user.id,
            PublishedItem.item_type == req.item_type,
            PublishedItem.name == req.name,
        )
    )
    dup = existing.scalar_one_or_none()
    if dup:
        dup.data_json = _json.dumps(data)
        dup.title = req.title
        dup.description = req.description
        await db.commit()
        return {"code": 0, "data": {"id": dup.id, "message": "Updated existing publication"}}

    item = PublishedItem(
        user_id=user.id, username=user.username, item_type=req.item_type,
        name=req.name, title=req.title, description=req.description,
        data_json=_json.dumps(data),
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return {"code": 0, "data": {"id": item.id, "title": item.title}}


@router.post("/import")
async def import_item(
    req: ImportRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Import a published item into the current user's account."""
    result = await db.execute(select(PublishedItem).where(PublishedItem.id == req.published_id))
    pub = result.scalar_one_or_none()
    if pub is None:
        raise HTTPException(status_code=404, detail="Published item not found")

    data = _json.loads(pub.data_json)

    if pub.item_type == "skill":
        from ..models.skill import SkillGroup
        # Copy the skill group with "imported-" prefix
        new_name = f"imported-{pub.username}-{pub.name}"
        existing = await db.execute(
            select(SkillGroup).where(
                SkillGroup.user_id == user.id, SkillGroup.name == new_name,
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail=f"You already imported this as '{new_name}'")
        sg = SkillGroup(
            user_id=user.id, name=new_name,
            description=f"Imported from {pub.username}: {pub.title}",
            skill_ids=_json.dumps(data.get("skill_ids", [])),
        )
        db.add(sg)
        await db.commit()
        return {"code": 0, "data": {"imported_as": new_name, "item_type": "skill"}}

    elif pub.item_type == "agent_config":
        from ..models.agent_config import AgentConfig
        new_name = f"imported-{pub.username}-{pub.name}"
        existing = await db.execute(
            select(AgentConfig).where(
                AgentConfig.user_id == user.id, AgentConfig.name == new_name,
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail=f"Already imported as '{new_name}'")
        cfg = AgentConfig(user_id=user.id, name=new_name, **{k: v for k, v in data.items() if k != "auth_token"})
        db.add(cfg)
        await db.commit()
        return {"code": 0, "data": {"imported_as": new_name, "item_type": "agent_config"}}

    elif pub.item_type == "env":
        from ..models.env_group import EnvGroup
        new_name = f"imported-{pub.username}-{pub.name}"
        existing = await db.execute(
            select(EnvGroup).where(
                EnvGroup.user_id == user.id, EnvGroup.name == new_name,
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail=f"Already imported as '{new_name}'")
        eg = EnvGroup(
            user_id=user.id, name=new_name,
            description=f"Imported from {pub.username}: {pub.title}",
            vars_json=_json.dumps(data.get("vars", {})),
        )
        db.add(eg)
        await db.commit()
        return {"code": 0, "data": {"imported_as": new_name, "item_type": "env"}}

    raise HTTPException(status_code=400, detail="Unknown item type")


@router.get("/my")
async def my_publications(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List the current user's published items."""
    result = await db.execute(
        select(PublishedItem).where(PublishedItem.user_id == user.id).order_by(PublishedItem.created_at.desc())
    )
    items = result.scalars().all()
    return {
        "code": 0,
        "data": {
            "items": [{
                "id": i.id, "user_id": i.user_id, "username": i.username, "item_type": i.item_type,
                "name": i.name, "title": i.title, "description": i.description,
                "created_at": i.created_at.isoformat() if i.created_at else None,
            } for i in items],
        },
    }


@router.delete("/publish/{item_id}")
async def unpublish(
    item_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PublishedItem).where(PublishedItem.id == item_id, PublishedItem.user_id == user.id)
    )
    item = result.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Not found")
    await db.delete(item)
    await db.commit()
    return {"code": 0, "message": "Unpublished"}
