from datetime import UTC, datetime, timedelta

from sqlalchemy import case, func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.token_usage import TokenUsage


async def record_usage(
    db: AsyncSession,
    user_id: str,
    driver: str,
    input_tokens: int,
    output_tokens: int,
    model: str = "unknown",
    cache_read: int = 0,
    cache_write: int = 0,
) -> TokenUsage:
    entry = TokenUsage(
        user_id=user_id,
        driver=driver,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cache_read_tokens=cache_read,
        cache_write_tokens=cache_write,
        model=model,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)

    # Check quota and alert if threshold exceeded (async, best-effort)
    try:
        await _check_quota_alert(db, user_id)
    except Exception:
        pass

    return entry


async def _check_quota_alert(db: AsyncSession, user_id: str):
    """Check if user has exceeded 80% of token budget and send WS notification."""
    from ..models.settings import SystemSetting

    summary = await get_summary(db, user_id)
    today_total = summary["today"]["total"]
    week_total = summary["this_week"]["total"]

    budget_result = await db.execute(
        select(SystemSetting).where(
            SystemSetting.key.in_(["default_token_budget_weekly", "default_token_budget_daily"])
        )
    )
    budget_map = {s.key: int(s.value) for s in budget_result.scalars().all() if s.value and s.value.isdigit()}
    weekly_cap = budget_map.get("default_token_budget_weekly", 0)
    daily_cap = budget_map.get("default_token_budget_daily", 0)

    triggered = False
    detail = ""

    if daily_cap > 0 and today_total >= daily_cap * 0.8 and today_total < daily_cap:
        triggered = True
        pct = round(today_total / daily_cap * 100)
        detail = f"Token budget: {pct}% of daily cap used ({today_total}/{daily_cap})"
    elif daily_cap > 0 and today_total >= daily_cap:
        triggered = True
        detail = f"Daily token cap reached! ({today_total}/{daily_cap})"

    if not triggered and weekly_cap > 0 and week_total >= weekly_cap * 0.8:
        triggered = True
        pct = round(week_total / weekly_cap * 100)
        detail = f"Token budget: {pct}% of weekly cap used ({week_total}/{weekly_cap})"

    if triggered:
        from ..services.event_bus import bus
        await bus.publish(user_id, "quota_warning", detail, {
            "today": today_total, "this_week": week_total,
            "daily_cap": daily_cap, "weekly_cap": weekly_cap,
        })


async def get_time_series(
    db: AsyncSession,
    user_id: str,
    period: str = "daily",
    from_date: datetime | None = None,
    to_date: datetime | None = None,
) -> list[dict]:
    if period == "hourly":
        group_expr = func.strftime("%Y-%m-%dT%H:00:00", TokenUsage.recorded_at)
    else:
        group_expr = func.strftime("%Y-%m-%d", TokenUsage.recorded_at)

    query = (
        select(
            group_expr.label("timestamp"),
            func.sum(TokenUsage.input_tokens).label("input_tokens"),
            func.sum(TokenUsage.output_tokens).label("output_tokens"),
            func.count().label("requests"),
        )
        .where(TokenUsage.user_id == user_id)
        .group_by("timestamp")
        .order_by("timestamp")
    )
    if from_date:
        query = query.where(TokenUsage.recorded_at >= from_date)
    if to_date:
        query = query.where(TokenUsage.recorded_at <= to_date)

    result = await db.execute(query)
    return [
        {
            "timestamp": row.timestamp,
            "input_tokens": row.input_tokens,
            "output_tokens": row.output_tokens,
            "total": (row.input_tokens or 0) + (row.output_tokens or 0),
            "requests": row.requests,
        }
        for row in result.all()
    ]


async def get_summary(db: AsyncSession, user_id: str) -> dict:
    """Return today/this_week/this_month token usage in a single query."""
    now = datetime.now(UTC).replace(tzinfo=None)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=now.weekday())
    month_start = today_start.replace(day=1)

    result = await db.execute(
        select(
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= today_start, TokenUsage.input_tokens), else_=0)
            ), 0).label("today_input"),
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= today_start, TokenUsage.output_tokens), else_=0)
            ), 0).label("today_output"),
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= week_start, TokenUsage.input_tokens), else_=0)
            ), 0).label("week_input"),
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= week_start, TokenUsage.output_tokens), else_=0)
            ), 0).label("week_output"),
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= month_start, TokenUsage.input_tokens), else_=0)
            ), 0).label("month_input"),
            func.coalesce(func.sum(
                case((TokenUsage.recorded_at >= month_start, TokenUsage.output_tokens), else_=0)
            ), 0).label("month_output"),
        ).where(TokenUsage.user_id == user_id)
    )
    row = result.one()
    return {
        "today": {"input": row.today_input, "output": row.today_output,
                   "total": row.today_input + row.today_output},
        "this_week": {"input": row.week_input, "output": row.week_output,
                       "total": row.week_input + row.week_output},
        "this_month": {"input": row.month_input, "output": row.month_output,
                        "total": row.month_input + row.month_output},
    }


async def get_admin_time_series(db: AsyncSession, period: str = "daily") -> list[dict]:
    if period == "hourly":
        group_expr = func.strftime("%Y-%m-%dT%H:00:00", TokenUsage.recorded_at)
    else:
        group_expr = func.strftime("%Y-%m-%d", TokenUsage.recorded_at)

    result = await db.execute(
        select(
            group_expr.label("timestamp"),
            func.sum(TokenUsage.input_tokens + TokenUsage.output_tokens).label("total_tokens"),
            func.count(func.distinct(TokenUsage.user_id)).label("user_count"),
        )
        .group_by("timestamp")
        .order_by("timestamp")
    )
    return [
        {
            "timestamp": row.timestamp,
            "total_tokens": row.total_tokens or 0,
            "user_count": row.user_count,
        }
        for row in result.all()
    ]
