from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.container_service import (
    get_container_status,
    restart_container,
    start_container,
    stop_container,
)

router = APIRouter(prefix="/api/containers", tags=["containers"])


def _container_to_dict(c) -> dict | None:
    if c is None:
        return None
    return {
        "status": c.status,
        "container_id": c.container_id,
        "port": c.port,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.get("/status")
async def status(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    c = await get_container_status(db, user.id)
    return {"code": 0, "data": _container_to_dict(c)}


@router.post("/start")
async def start(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await start_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/stop")
async def stop(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await stop_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restart")
async def restart(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await restart_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
