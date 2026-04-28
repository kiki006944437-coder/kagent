import asyncio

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
from ..services.container_service import get_container_status
from ..services.conversation_service import send_message
from ..services.stats_service import record_usage

router = APIRouter(prefix="/api/conversation", tags=["conversation"])


class SendMessageRequest(BaseModel):
    prompt: str
    history: list[dict] | None = None
    conversation_id: str | None = None


def _estimate_tokens(text: str) -> int:
    return max(1, len(text) // 3)


@router.post("/send")
async def send(
    req: SendMessageRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    container = await get_container_status(db, user.id)
    if container is None or container.status != "running":
        raise HTTPException(status_code=400, detail="Container not running")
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


@router.get("/sessions")
async def list_sessions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == user.id)
        .order_by(Conversation.created_at.desc())
    )
    sessions = []
    for c in result.scalars().all():
        cnt_result = await db.execute(
            select(func.count()).select_from(Message).where(Message.conversation_id == c.id)
        )
        sessions.append(
            {
                "id": c.id,
                "title": c.title,
                "created_at": c.created_at.isoformat() if c.created_at else None,
                "message_count": cnt_result.scalar() or 0,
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
    container = await get_container_status(db, user.id)
    if container is None or container.status != "running":
        raise HTTPException(status_code=400, detail="Container not running")

    async def generate():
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
            env_vars["ANTHROPIC_MODEL"] = cfg.model
        client = _docker.from_env()
        import shlex
        cmd = shlex.join(["claude", "-p", req.prompt, "--output-format", "stream-json", "--verbose"])
        exec_id = client.api.exec_create(
            container.container_id, cmd, stdout=True, stderr=True, environment=env_vars
        )["Id"]
        sock = client.api.exec_start(exec_id, detach=False)
        loop = asyncio.get_event_loop()
        try:
            while True:
                data = await loop.run_in_executor(None, sock.read, 4096)
                if not data:
                    break
                yield f"data: {data.decode('utf-8', errors='replace')}\n\n"
        except Exception:
            pass
        finally:
            try:
                sock.close()
            except Exception:
                pass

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
