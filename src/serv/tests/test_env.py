"""Tests for env groups API."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_env_groups_list(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/env/groups", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "groups" in resp.json()["data"]


@pytest.mark.asyncio
async def test_env_groups_requires_auth(client: AsyncClient):
    resp = await client.get("/api/env/groups")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_env_create_and_delete(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}

    resp = await client.post("/api/env/groups", json={
        "name": "test-env", "description": "test",
        "vars": [{"key": "KEY", "value": "val"}],
    }, headers=headers)
    assert resp.status_code == 200

    resp = await client.delete("/api/env/groups/test-env", headers=headers)
    assert resp.status_code == 200
