import time as _time

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..services.audit_service import log_action
from ..services.auth_service import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

_login_attempts: dict[str, list[float]] = {}


class LoginRequest(BaseModel):
    username: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


@router.post("/login", response_model=dict)
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    # Rate limit: max 5 failed attempts per minute
    now = _time.time()
    attempts = [t for t in _login_attempts.get(req.username, []) if now - t < 60]
    if len(attempts) >= 5:
        raise HTTPException(status_code=429, detail="Too many attempts. Try again later.")
    result = await db.execute(select(User).where(User.username == req.username))
    user = result.scalar_one_or_none()
    if user is None or not verify_password(req.password, user.password_hash):
        attempts.append(now)
        _login_attempts[req.username] = attempts
        raise HTTPException(status_code=401, detail="Invalid username or password")
    _login_attempts.pop(req.username, None)
    from datetime import UTC, datetime

    user.last_login = datetime.now(UTC)
    await db.commit()
    if not user.is_active:
        raise HTTPException(status_code=401, detail="User is disabled")
    await log_action(db, user.id, "login", f"User {user.username} logged in")
    return {
        "code": 0,
        "data": {
            "access_token": create_access_token(user.id),
            "refresh_token": create_refresh_token(user.id),
            "token_type": "bearer",
            "expires_in": 15 * 60,
        },
    }


@router.post("/refresh", response_model=dict)
async def refresh(req: RefreshRequest, db: AsyncSession = Depends(get_db)):
    payload = decode_token(req.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid token type")
    user_id = payload.get("sub") or ""
    # Verify user still exists and is active
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or disabled")
    return {
        "code": 0,
        "data": {
            "access_token": create_access_token(user_id),
            "refresh_token": create_refresh_token(user_id),
            "token_type": "bearer",
            "expires_in": 15 * 60,
        },
    }


def _validate_password_strength(password: str) -> str | None:
    """Return error message if password is too weak, else None."""
    if len(password) < 8:
        return "Password must be at least 8 characters"
    has_upper = any(c.isupper() for c in password)
    has_lower = any(c.islower() for c in password)
    has_digit = any(c.isdigit() for c in password)
    has_special = any(not c.isalnum() for c in password)
    types = sum([has_upper, has_lower, has_digit, has_special])
    if types < 2:
        return "Password must contain at least 2 of: uppercase, lowercase, digit, special character"
    return None


# Registration rate limit: 5 per 10 minutes per IP
_reg_attempts: dict[str, list[float]] = {}


@router.get("/me/preferences")
async def get_preferences(
    user: User = Depends(get_current_user),
):
    import json as _json
    prefs = _json.loads(user.preferences_json) if user.preferences_json else {}
    return {"code": 0, "data": {"preferences": prefs}}


@router.put("/me/preferences")
async def update_preferences(
    prefs: dict,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    import json as _json
    user.preferences_json = _json.dumps(prefs)
    await db.commit()
    return {"code": 0, "data": {"preferences": prefs}}


@router.post("/register")
async def register(req: LoginRequest, db: AsyncSession = Depends(get_db), request: Request = None):
    if len(req.username) < 3:
        raise HTTPException(status_code=400, detail="Username must be at least 3 characters")

    pw_err = _validate_password_strength(req.password)
    if pw_err:
        raise HTTPException(status_code=400, detail=pw_err)

    # Rate limit registration by IP
    import time as _t
    ip = getattr(request, "client", None)
    ip_str = ip.host if ip else "unknown"
    now = _t.time()
    _reg_attempts.setdefault(ip_str, [])
    _reg_attempts[ip_str] = [t for t in _reg_attempts[ip_str] if t > now - 600]
    if len(_reg_attempts[ip_str]) >= 5:
        raise HTTPException(status_code=429, detail="Too many registration attempts. Try again later.")
    _reg_attempts[ip_str].append(now)

    existing = await db.execute(select(User).where(User.username == req.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already exists")
    user = User(username=req.username, password_hash=hash_password(req.password))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    # Auto-create AgentConfig
    from ..models.agent_config import AgentConfig

    cfg = AgentConfig(user_id=user.id)
    db.add(cfg)
    await db.commit()
    return {
        "code": 0,
        "data": {
            "id": user.id,
            "username": user.username,
            "access_token": create_access_token(user.id),
            "refresh_token": create_refresh_token(user.id),
            "token_type": "bearer",
            "expires_in": 15 * 60,
        },
    }


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str


@router.post("/change-password")
async def change_password(
    req: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(req.old_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect current password")
    if len(req.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    user.password_hash = hash_password(req.new_password)
    await db.commit()
    return {"code": 0, "message": "Password changed"}


@router.post("/logout", response_model=dict)
async def logout(user: User = Depends(get_current_user)):
    return {"code": 0, "message": "Logged out"}
