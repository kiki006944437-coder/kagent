"""Tests for container endpoints that don't require Docker."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_idle_timeout_no_worker(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/idle-timeout", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_workers_list_returns_array(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/workers", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert isinstance(resp.json()["data"]["workers"], list)


@pytest.mark.asyncio
async def test_workers_stats_returns_object(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/workers/stats", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert isinstance(resp.json()["data"]["stats"], dict)
