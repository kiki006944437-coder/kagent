"""Tests for extensions API."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_ext_list_returns_ok(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/ext/list", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["code"] == 0


@pytest.mark.asyncio
async def test_ext_list_by_type(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/ext/list", params={"item_type": "skill"}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_ext_my_returns_ok(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/ext/my", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["code"] == 0


@pytest.mark.asyncio
async def test_ext_requires_auth(client: AsyncClient):
    resp = await client.get("/api/ext/list")
    assert resp.status_code in (401, 403)
