"""Activity feed API — aggregated timeline of user and system events."""

from fastapi import APIRouter, Depends
from sqlalchemy import select, union_all, literal, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.audit_log import AuditLog
from ..models.container import Container
from ..models.conversation import Conversation
from ..models.user import User
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/activity", tags=["activity"])


@router.get("/feed")
async def activity_feed(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limit: int = 50,
):
    """Return a unified activity timeline for the current user."""

    # 1. Audit log events
    audit_q = (
        select(
            AuditLog.created_at.label("ts"),
            AuditLog.action.label("event_type"),
            AuditLog.detail.label("detail"),
            literal("audit", type_=str).label("source"),
            AuditLog.user_id.label("user_id"),
        )
        .where(AuditLog.user_id == user.id)
    )

    # 2. Worker creation events
    worker_q = (
        select(
            Container.created_at.label("ts"),
            literal("worker_created", type_=str).label("event_type"),
            func.coalesce(Container.name, "Worker").label("detail"),
            literal("worker", type_=str).label("source"),
            Container.user_id.label("user_id"),
        )
        .where(Container.user_id == user.id)
    )

    # 3. Conversation events
    conv_q = (
        select(
            Conversation.created_at.label("ts"),
            literal("conversation_started", type_=str).label("event_type"),
            Conversation.title.label("detail"),
            literal("conversation", type_=str).label("source"),
            Conversation.user_id.label("user_id"),
        )
        .where(Conversation.user_id == user.id)
    )

    combined = union_all(audit_q, worker_q, conv_q).alias()
    result = await db.execute(
        select(combined)
        .order_by(desc(combined.c.ts))
        .limit(limit)
    )

    events = []
    for row in result.all():
        events.append({
            "timestamp": row.ts.isoformat() if row.ts else None,
            "event_type": row.event_type,
            "detail": row.detail or "",
            "source": row.source,
        })

    return {"code": 0, "data": {"events": events, "count": len(events)}}
