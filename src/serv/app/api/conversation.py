from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.container_service import get_container_status
from ..services.conversation_service import send_message

router = APIRouter(prefix="/api/conversation", tags=["conversation"])


class SendMessageRequest(BaseModel):
    prompt: str
    history: list[dict] | None = None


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
        return {"code": 0, "data": {"response": response}}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
