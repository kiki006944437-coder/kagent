"""OAuth/SSO endpoints — GitHub & Google login. Set credentials in admin settings."""

import secrets
import urllib.parse

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import settings
from ..database import get_db
from ..models.settings import SystemSetting
from ..models.user import User
from ..services.auth_service import create_access_token, create_refresh_token, hash_password

router = APIRouter(prefix="/api/oauth", tags=["oauth"])

OAUTH_STATES: dict[str, dict] = {}  # state_token -> {provider, redirect_uri}

GITHUB_AUTH_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_USER_URL = "https://api.github.com/user"

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USER_URL = "https://www.googleapis.com/oauth2/v2/userinfo"


async def _get_oauth_setting(key: str, db: AsyncSession) -> str | None:
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    s = result.scalar_one_or_none()
    return s.value if s else None


@router.get("/providers")
async def list_providers(db: AsyncSession = Depends(get_db)):
    """List available OAuth providers with their login URLs."""
    providers = []
    for provider in ("github", "google"):
        client_id = await _get_oauth_setting(f"oauth_{provider}_client_id", db)
        if client_id:
            providers.append({
                "provider": provider,
                "login_url": f"/api/oauth/{provider}/login",
            })
    return {"code": 0, "data": {"providers": providers}}


@router.get("/github/login")
async def github_login(redirect_uri: str = "", db: AsyncSession = Depends(get_db)):
    client_id = await _get_oauth_setting("oauth_github_client_id", db)
    if not client_id:
        raise HTTPException(status_code=400, detail="GitHub OAuth not configured")
    state = secrets.token_urlsafe(32)
    OAUTH_STATES[state] = {"provider": "github", "redirect_uri": redirect_uri}
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri or str(settings.base_url) + "/api/oauth/github/callback",
        "scope": "read:user user:email",
        "state": state,
    }
    return {"code": 0, "data": {"url": f"{GITHUB_AUTH_URL}?{urllib.parse.urlencode(params)}"}}


@router.get("/github/callback")
async def github_callback(code: str, state: str, db: AsyncSession = Depends(get_db)):
    state_data = OAUTH_STATES.pop(state, None)
    if not state_data:
        raise HTTPException(status_code=400, detail="Invalid OAuth state")

    client_id = await _get_oauth_setting("oauth_github_client_id", db)
    client_secret = await _get_oauth_setting("oauth_github_client_secret", db)
    if not client_id or not client_secret:
        raise HTTPException(status_code=400, detail="GitHub OAuth not configured")

    # Exchange code for access token
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            GITHUB_TOKEN_URL,
            json={"client_id": client_id, "client_secret": client_secret, "code": code},
            headers={"Accept": "application/json"},
        )
        token_data = resp.json()
        access_token = token_data.get("access_token")
        if not access_token:
            raise HTTPException(status_code=400, detail=f"GitHub auth failed: {token_data}")

        # Get user info
        resp = await client.get(
            GITHUB_USER_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        user_info = resp.json()
        github_id = str(user_info.get("id"))
        username = user_info.get("login") or f"github_{github_id[:8]}"
        email = user_info.get("email") or ""

    return await _oauth_login(db, username, email, "github", github_id)


@router.get("/google/login")
async def google_login(redirect_uri: str = "", db: AsyncSession = Depends(get_db)):
    client_id = await _get_oauth_setting("oauth_google_client_id", db)
    if not client_id:
        raise HTTPException(status_code=400, detail="Google OAuth not configured")
    state = secrets.token_urlsafe(32)
    OAUTH_STATES[state] = {"provider": "google", "redirect_uri": redirect_uri}
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri or str(settings.base_url) + "/api/oauth/google/callback",
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
    }
    return {"code": 0, "data": {"url": f"{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}"}}


@router.get("/google/callback")
async def google_callback(code: str, state: str, db: AsyncSession = Depends(get_db)):
    state_data = OAUTH_STATES.pop(state, None)
    if not state_data:
        raise HTTPException(status_code=400, detail="Invalid OAuth state")

    client_id = await _get_oauth_setting("oauth_google_client_id", db)
    client_secret = await _get_oauth_setting("oauth_google_client_secret", db)
    if not client_id or not client_secret:
        raise HTTPException(status_code=400, detail="Google OAuth not configured")

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": client_id, "client_secret": client_secret,
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": state_data["redirect_uri"] or str(settings.base_url) + "/api/oauth/google/callback",
            },
        )
        token_data = resp.json()
        access_token = token_data.get("access_token")
        if not access_token:
            raise HTTPException(status_code=400, detail=f"Google auth failed: {token_data}")

        resp = await client.get(
            GOOGLE_USER_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        user_info = resp.json()
        google_id = str(user_info.get("id"))
        username = user_info.get("email", "").split("@")[0] or f"google_{google_id[:8]}"
        email = user_info.get("email") or ""

    return await _oauth_login(db, username, email, "google", google_id)


async def _oauth_login(db: AsyncSession, username: str, email: str, provider: str, provider_id: str):
    """Find or create user, return JWT tokens."""
    # Try to find existing user with this OAuth binding
    result = await db.execute(
        select(User).where(User.wechat_openid == f"{provider}:{provider_id}")
    )
    user = result.scalar_one_or_none()

    if user is None:
        # Try by username
        result = await db.execute(select(User).where(User.username == username))
        user = result.scalar_one_or_none()
        if user:
            user.wechat_openid = f"{provider}:{provider_id}"
        else:
            user = User(
                username=username,
                password_hash=hash_password(secrets.token_urlsafe(32)),
                wechat_openid=f"{provider}:{provider_id}",
            )
            db.add(user)
        await db.commit()
        await db.refresh(user)

    # Redirect to frontend with tokens in URL hash
    from fastapi.responses import RedirectResponse
    import urllib.parse

    access_token = create_access_token(user.id)
    refresh_token = create_refresh_token(user.id)
    params = urllib.parse.urlencode({
        "access_token": access_token,
        "refresh_token": refresh_token,
        "username": user.username,
    })
    redirect_to = state_data.get("redirect_uri", "/login") if state_data else "/login"
    return RedirectResponse(f"{redirect_to}?oauth=success&{params}")
