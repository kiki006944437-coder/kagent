"""Tests for activity feed API."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_activity_feed_returns_events(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/activity/feed", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "events" in resp.json()["data"]


@pytest.mark.asyncio
async def test_activity_feed_with_limit(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/activity/feed", params={"limit": 5}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    events = resp.json()["data"]["events"]
    assert len(events) <= 5


@pytest.mark.asyncio
async def test_activity_feed_unauthorized(client: AsyncClient):
    resp = await client.get("/api/activity/feed")
    assert resp.status_code == 401
