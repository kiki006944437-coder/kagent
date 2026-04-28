from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.audit_log import AuditLog


async def log_action(
    db: AsyncSession,
    user_id: str | None,
    action: str,
    detail: str | None = None,
    ip_address: str | None = None,
) -> None:
    entry = AuditLog(
        user_id=user_id,
        action=action,
        detail=detail,
        ip_address=ip_address,
    )
    db.add(entry)
    await db.commit()


async def get_logs(
    db: AsyncSession,
    user_id: str | None = None,
    limit: int = 50,
) -> list[AuditLog]:
    query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    result = await db.execute(query)
    return list(result.scalars().all())
