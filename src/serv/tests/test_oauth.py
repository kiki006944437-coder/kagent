"""Tests for OAuth/SSO endpoints."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_oauth_providers_empty_by_default(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/oauth/providers", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["providers"] == []


@pytest.mark.asyncio
async def test_oauth_github_login_not_configured(client: AsyncClient):
    resp = await client.get("/api/oauth/github/login")
    assert resp.status_code in (400, 401)


@pytest.mark.asyncio
async def test_oauth_google_login_not_configured(client: AsyncClient):
    resp = await client.get("/api/oauth/google/login")
    assert resp.status_code in (400, 401)


@pytest.mark.asyncio
async def test_oauth_github_callback_invalid_state(client: AsyncClient):
    resp = await client.get("/api/oauth/github/callback", params={"code": "test", "state": "bad"})
    assert resp.status_code == 400
