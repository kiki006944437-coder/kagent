from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.stats_service import get_summary, get_time_series

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/tokens")
async def token_stats(
    period: str = Query("daily", pattern="^(hourly|daily)$"),
    from_date: Optional[str] = Query(None, alias="from"),
    to_date: Optional[str] = Query(None, alias="to"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from_dt = datetime.fromisoformat(from_date) if from_date else None
    to_dt = datetime.fromisoformat(to_date) if to_date else None
    points = await get_time_series(db, user.id, period, from_dt, to_dt)
    return {"code": 0, "data": {"period": period, "points": points}}


@router.get("/tokens/summary")
async def token_summary(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    summary = await get_summary(db, user.id)
    return {"code": 0, "data": summary}
