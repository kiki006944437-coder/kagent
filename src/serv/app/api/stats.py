from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from sqlalchemy import select

from ..database import get_db
from ..models.settings import SystemSetting
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.stats_service import get_summary, get_time_series

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/tokens")
async def token_stats(
    period: str = Query("daily", pattern="^(hourly|daily)$"),
    from_date: str | None = Query(None, alias="from"),
    to_date: str | None = Query(None, alias="to"),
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


@router.get("/tokens/budget")
async def token_budget(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return token usage vs budget cap for the current user."""
    summary = await get_summary(db, user.id)
    today_tokens = summary.get("today", {}).get("total", 0)
    week_tokens = summary.get("this_week", {}).get("total", 0) if "this_week" in summary else today_tokens

    # Get budget settings (admin-configurable)
    budget_result = await db.execute(
        select(SystemSetting).where(SystemSetting.key.in_(["default_token_budget_weekly", "default_token_budget_daily"]))
    )
    budget_map = {s.key: int(s.value) for s in budget_result.scalars().all() if s.value}
    weekly_cap = budget_map.get("default_token_budget_weekly", 0)
    daily_cap = budget_map.get("default_token_budget_daily", 0)

    return {
        "code": 0,
        "data": {
            "today": today_tokens,
            "this_week": week_tokens,
            "daily_cap": daily_cap,
            "weekly_cap": weekly_cap,
            "daily_pct": round(today_tokens / daily_cap * 100, 1) if daily_cap > 0 else 0,
            "weekly_pct": round(week_tokens / weekly_cap * 100, 1) if weekly_cap > 0 else 0,
        },
    }
