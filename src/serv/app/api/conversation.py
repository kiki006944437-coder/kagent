from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.agent_config import AgentConfig
from ..models.conversation import Conversation, Message
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.container_service import get_container_by_id, list_user_containers
from ..services.conversation_service import send_message
from ..services.stats_service import record_usage

router = APIRouter(prefix="/api/conversation", tags=["conversation"])


@router.get("/export-all")
async def export_all_sessions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Export all user conversations as a ZIP archive."""
    import io
    import json as _json
    import zipfile

    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == user.id)
        .order_by(Conversation.created_at.desc())
    )
    convs = result.scalars().all()

    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for conv in convs:
            msg_result = await db.execute(
                select(Message)
                .where(Message.conversation_id == conv.id)
                .order_by(Message.created_at.asc())
            )
            messages = [
                {"role": m.role, "content": m.content, "created_at": m.created_at.isoformat() if m.created_at else None}
                for m in msg_result.scalars().all()
            ]
            data = _json.dumps({
                "title": conv.title,
                "created_at": conv.created_at.isoformat() if conv.created_at else None,
                "messages": messages,
            }, indent=2, ensure_ascii=False)
            # Sanitize filename
            safe_name = "".join(c for c in conv.title if c.isalnum() or c in " _-")[:50] or "chat"
            zf.writestr(f"{safe_name}-{conv.id[:8]}.json", data)

    zip_buf.seek(0)
    from fastapi.responses import StreamingResponse
    return StreamingResponse(
        zip_buf,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=k-agent-conversations-{len(convs)}.zip"},
    )


@router.get("/search")
async def search_messages(
    q: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    limit: int = 20,
    regex: bool = False,
    from_date: str | None = None,
    to_date: str | None = None,
):
    """Search across all message content in user's conversations.

    Supports: plain text (ILIKE), regex (SQLite REGEXP), time range filter.
    """
    import re as _re
    from datetime import datetime, timezone

    if not q.strip():
        return {"code": 0, "data": {"results": []}}

    conditions = [Conversation.user_id == user.id]

    if regex:
        # Validate regex before passing to DB
        try:
            _re.compile(q)
        except _re.error as e:
            return {"code": 1, "message": f"Invalid regex: {e}"}
        conditions.append(Message.content.regexp_match(q))
    else:
        conditions.append(Message.content.ilike(f"%{q}%"))

    if from_date:
        try:
            fd = datetime.fromisoformat(from_date)
            conditions.append(Message.created_at >= fd)
        except ValueError:
            pass

    if to_date:
        try:
            td = datetime.fromisoformat(to_date).replace(hour=23, minute=59, second=59)
            conditions.append(Message.created_at <= td)
        except ValueError:
            pass

    # Find messages matching the query
    result = await db.execute(
        select(Message, Conversation.title)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(*conditions)
        .order_by(Message.created_at.desc())
        .limit(limit)
    )
    results = []
    for msg, conv_title in result.all():
        # Extract a snippet around the match
        content = msg.content or ""
        lower_content = content.lower()
        q_lower = q.lower()
        idx = lower_content.find(q_lower)
        start = max(0, idx - 40)
        end = min(len(content), idx + len(q) + 40)
        snippet = ("..." if start > 0 else "") + content[start:end] + ("..." if end < len(content) else "")

        results.append({
            "conversation_id": msg.conversation_id,
            "conversation_title": conv_title,
            "role": msg.role,
            "snippet": snippet,
            "created_at": msg.created_at.isoformat() if msg.created_at else None,
        })
    return {"code": 0, "data": {"results": results, "query": q, "count": len(results)}}


class SendMessageRequest(BaseModel):
    prompt: str
    history: list[dict] | None = None
    conversation_id: str | None = None
    worker_id: str | None = None


def _estimate_tokens(text: str) -> int:
    return max(1, len(text) // 3)


async def _resolve_container(db: AsyncSession, user_id: str, worker_id: str | None):
    if worker_id:
        c = await get_container_by_id(db, worker_id)
        if c is None or c.user_id != user_id:
            raise HTTPException(status_code=404, detail="Worker not found")
        return c
    workers = await list_user_containers(db, user_id)
    for w in workers:
        if w.status == "running":
            return w
    raise HTTPException(status_code=400, detail="No running worker")


@router.post("/send")
async def send(
    req: SendMessageRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    container = await _resolve_container(db, user.id, req.worker_id)
    try:
        response = await send_message(db, container, req.prompt, history=req.history)
        # Record token usage
        cfg_result = await db.execute(select(AgentConfig).where(AgentConfig.user_id == user.id))
        cfg = cfg_result.scalar_one_or_none()
        driver = cfg.driver if cfg else "claude"
        model = cfg.model if cfg else "unknown"
        input_text = req.prompt
        if req.history:
            input_text = "\n".join(m.get("content", "") for m in req.history) + "\n" + req.prompt
        in_tok = _estimate_tokens(input_text)
        out_tok = _estimate_tokens(response)
        await record_usage(db, user.id, driver, in_tok, out_tok, model)

        # Save messages if conversation_id provided
        conv_id = req.conversation_id
        if conv_id is None:
            conv = Conversation(user_id=user.id, title=req.prompt[:80] or "New Chat")
            db.add(conv)
            await db.commit()
            await db.refresh(conv)
            conv_id = conv.id
        db.add(Message(conversation_id=conv_id, role="user", content=req.prompt))
        db.add(Message(conversation_id=conv_id, role="assistant", content=response))
        await db.commit()

        return {"code": 0, "data": {"response": response, "conversation_id": conv_id}}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sessions")
async def create_session(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    title: str = "New Chat",
):
    """Create a new empty conversation session."""
    conv = Conversation(user_id=user.id, title=title[:200])
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return {"code": 0, "data": {"id": conv.id, "title": conv.title}}


@router.get("/sessions")
async def list_sessions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    q: str = "",
    tag: str = "",
):
    stmt = select(Conversation).where(Conversation.user_id == user.id)
    if q:
        stmt = stmt.where(Conversation.title.ilike(f"%{q}%"))
    if tag:
        stmt = stmt.where(Conversation.tags.like(f"%{tag}%"))
    result = await db.execute(stmt.order_by(Conversation.pinned.desc(), Conversation.created_at.desc()))
    conversations = result.scalars().all()
    # Batch-fetch message counts in one query to avoid N+1
    conv_ids = [c.id for c in conversations]
    count_map: dict[str, int] = {}
    if conv_ids:
        cnt_result = await db.execute(
            select(Message.conversation_id, func.count())
            .where(Message.conversation_id.in_(conv_ids))
            .group_by(Message.conversation_id)
        )
        count_map = {row[0]: row[1] for row in cnt_result.all()}
    sessions = []
    for c in conversations:
        sessions.append(
            {
                "id": c.id,
                "title": c.title,
                "tags": c.tags or "",
                "pinned": bool(c.pinned),
                "created_at": c.created_at.isoformat() if c.created_at else None,
                "message_count": count_map.get(c.id, 0),
            }
        )
    return {"code": 0, "data": {"sessions": sessions}}


@router.put("/sessions/{session_id}/rename")
async def rename_session(
    session_id: str,
    title: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    conv.title = title
    await db.commit()
    return {"code": 0, "message": "Renamed"}


@router.put("/sessions/{session_id}/tags")
async def update_tags(
    session_id: str,
    tags: str = "",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    conv.tags = tags.strip() or None
    await db.commit()
    return {"code": 0, "data": {"tags": tags.strip()}}


@router.post("/sessions/{session_id}/pin")
async def toggle_pin(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    conv.pinned = not conv.pinned
    await db.commit()
    return {"code": 0, "data": {"pinned": conv.pinned}}


@router.post("/sessions/{session_id}/share")
async def share_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    from uuid import uuid4

    conv.share_token = uuid4().hex
    await db.commit()
    return {"code": 0, "data": {"share_token": conv.share_token, "share_url": f"/share/{conv.share_token}"}}


@router.post("/sessions/{session_id}/unshare")
async def unshare_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    conv.share_token = None
    await db.commit()
    return {"code": 0, "message": "Unshared"}


@router.get("/shared/{share_token}")
async def view_shared(
    share_token: str,
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.share_token == share_token)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404, detail="Shared conversation not found")
    msg_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
    )
    messages = [
        {"role": m.role, "content": m.content, "created_at": m.created_at.isoformat() if m.created_at else None}
        for m in msg_result.scalars().all()
    ]
    return {
        "code": 0,
        "data": {
            "title": conv.title,
            "created_at": conv.created_at.isoformat() if conv.created_at else None,
            "messages": messages,
        },
    }


@router.get("/sessions/{session_id}/messages")
async def get_messages(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify ownership
    conv = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    if conv.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Session not found")
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == session_id)
        .order_by(Message.created_at.asc())
    )
    messages = [
        {
            "role": m.role,
            "content": m.content,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in result.scalars().all()
    ]
    return {"code": 0, "data": {"messages": messages}}


@router.post("/stream")
async def stream_send(
    req: SendMessageRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    container = await _resolve_container(db, user.id, req.worker_id)

    async def generate():
        import shlex

        import docker as _docker

        from ..models.agent_config import AgentConfig
        from ..services.encryption import decrypt
        cfg_result = await db.execute(select(AgentConfig).where(AgentConfig.user_id == user.id))
        cfg = cfg_result.scalar_one_or_none()
        env_vars = {}
        if cfg:
            env_vars["ANTHROPIC_BASE_URL"] = cfg.base_url
            if cfg.auth_token_encrypted:
                env_vars["ANTHROPIC_AUTH_TOKEN"] = decrypt(cfg.auth_token_encrypted)
        client = _docker.from_env()
        cmd = shlex.join([
            "claude", "-p", req.prompt,
            "--output-format", "stream-json", "--verbose",
        ])
        exec_id = client.api.exec_create(
            container.container_id, cmd, stdout=True, stderr=True, environment=env_vars
        )["Id"]
        for chunk in client.api.exec_start(exec_id, stream=True):
            if chunk:
                yield f"data: {chunk.decode('utf-8', errors='replace')}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.get("/sessions/{session_id}/export")
async def export_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    format: str = "md",
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404)
    msg_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == session_id)
        .order_by(Message.created_at.asc())
    )
    messages = msg_result.scalars().all()

    import json as _json

    from fastapi.responses import PlainTextResponse
    if format == "json":
        data = {
            "title": conv.title,
            "messages": [{"role": m.role, "content": m.content} for m in messages],
        }
        return PlainTextResponse(
            _json.dumps(data, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f"attachment; filename=chat-{session_id[:8]}.json"},
        )
    md = f"# {conv.title}\n\n"
    for m in messages:
        role = "**User**" if m.role == "user" else "**Claude**"
        md += f"{role}:\n{m.content}\n\n"
    return PlainTextResponse(
        md,
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename=chat-{session_id[:8]}.md"},
    )


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404, detail="Session not found")
    # Delete messages first
    msg_result = await db.execute(select(Message).where(Message.conversation_id == session_id))
    for m in msg_result.scalars().all():
        await db.delete(m)
    await db.delete(conv)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


@router.post("/sessions/{session_id}/regenerate")
async def regenerate_last(
    session_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete last assistant message (for regeneration by client re-sending)."""
    conv_result = await db.execute(
        select(Conversation).where(Conversation.id == session_id, Conversation.user_id == user.id)
    )
    conv = conv_result.scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # Delete the last assistant message
    last_msg_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == session_id, Message.role == "assistant")
        .order_by(Message.created_at.desc())
        .limit(1)
    )
    last_msg = last_msg_result.scalar_one_or_none()
    if last_msg:
        await db.delete(last_msg)
        await db.commit()
        return {"code": 0, "message": "Last response removed — re-send to regenerate"}

    return {"code": 0, "message": "No assistant message to regenerate"}


@router.post("/sessions/bulk-delete")
async def bulk_delete_sessions(
    session_ids: list[str],
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple conversations at once."""
    deleted = 0
    for sid in session_ids:
        conv_result = await db.execute(
            select(Conversation).where(Conversation.id == sid, Conversation.user_id == user.id)
        )
        conv = conv_result.scalar_one_or_none()
        if conv is None:
            continue
        msg_result = await db.execute(select(Message).where(Message.conversation_id == sid))
        for m in msg_result.scalars().all():
            await db.delete(m)
        await db.delete(conv)
        deleted += 1
    await db.commit()
    return {"code": 0, "data": {"deleted": deleted, "total": len(session_ids)}}
