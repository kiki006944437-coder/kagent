"""Prompt snippets API — CRUD for reusable prompt templates."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.prompt_snippet import PromptSnippet
from ..models.user import User
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/snippets", tags=["snippets"])


class SnippetRequest(BaseModel):
    name: str
    content: str


@router.get("")
async def list_snippets(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PromptSnippet).where(PromptSnippet.user_id == user.id).order_by(PromptSnippet.name)
    )
    snippets = [
        {"id": s.id, "name": s.name, "content": s.content,
         "created_at": s.created_at.isoformat() if s.created_at else None}
        for s in result.scalars().all()
    ]
    return {"code": 0, "data": {"snippets": snippets}}


@router.post("")
async def create_snippet(
    req: SnippetRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    s = PromptSnippet(user_id=user.id, name=req.name.strip(), content=req.content)
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return {"code": 0, "data": {"id": s.id, "name": s.name}}


@router.delete("/{snippet_id}")
async def delete_snippet(
    snippet_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PromptSnippet).where(PromptSnippet.id == snippet_id, PromptSnippet.user_id == user.id)
    )
    s = result.scalar_one_or_none()
    if s is None:
        raise HTTPException(status_code=404, detail="Not found")
    await db.delete(s)
    await db.commit()
    return {"code": 0, "message": "Deleted"}
