"""Tests for conversation operations: search, bulk delete, export."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


async def _create_session(client: AsyncClient, headers: dict) -> str:
    resp = await client.post("/api/conversation/sessions", params={"title": "Search Test"}, headers=headers)
    return resp.json()["data"]["id"]


@pytest.mark.asyncio
async def test_search_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/conversation/search", params={"q": "nonexistent"}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["results"] == []


@pytest.mark.asyncio
async def test_bulk_delete_sessions(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}
    sid1 = await _create_session(client, headers)
    sid2 = await _create_session(client, headers)

    resp = await client.post(
        "/api/conversation/sessions/bulk-delete",
        json=[sid1, sid2],
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["deleted"] == 2


@pytest.mark.asyncio
async def test_export_session(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}
    sid = await _create_session(client, headers)

    resp = await client.get(f"/api/conversation/sessions/{sid}/export", headers=headers)
    assert resp.status_code == 200
    assert "attachment" in resp.headers.get("content-disposition", "")


@pytest.mark.asyncio
async def test_session_not_found(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/conversation/sessions/nonexistent/messages", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 404
