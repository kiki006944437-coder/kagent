from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.agent_config import AgentConfig
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.container_service import get_container_status
from ..services.conversation_service import send_message
from ..services.stats_service import record_usage

router = APIRouter(prefix="/api/conversation", tags=["conversation"])


class SendMessageRequest(BaseModel):
    prompt: str
    history: list[dict] | None = None


def _estimate_tokens(text: str) -> int:
    # Rough estimation: ~4 chars per token for mixed CN/EN text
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
        from sqlalchemy import select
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
        return {"code": 0, "data": {"response": response}}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
