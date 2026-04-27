from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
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
    return entry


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

    now = datetime.now(UTC).replace(tzinfo=None)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=now.weekday())

    async def _sum_since(since: datetime) -> dict:
        result = await db.execute(
            select(
                func.coalesce(func.sum(TokenUsage.input_tokens), 0),
                func.coalesce(func.sum(TokenUsage.output_tokens), 0),
            ).where(
                TokenUsage.user_id == user_id,
                TokenUsage.recorded_at >= since,
            )
        )
        inp, out = result.one()
        return {"input": inp, "output": out, "total": inp + out}

    month_start = today_start.replace(day=1)
    return {
        "today": await _sum_since(today_start),
        "this_week": await _sum_since(week_start),
        "this_month": await _sum_since(month_start),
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
