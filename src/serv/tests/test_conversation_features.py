"""Tests for conversation sharing, pinning, and tags APIs."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


async def _create_session(client: AsyncClient, headers: dict) -> str:
    resp = await client.post("/api/conversation/sessions", params={"title": "Test Chat"}, headers=headers)
    return resp.json()["data"]["id"]


@pytest.mark.asyncio
async def test_share_and_unshare(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}
    sid = await _create_session(client, headers)

    # Share
    resp = await client.post(f"/api/conversation/sessions/{sid}/share", headers=headers)
    assert resp.status_code == 200
    token_val = resp.json()["data"]["share_token"]
    assert token_val

    # View shared (no auth needed)
    resp = await client.get(f"/api/conversation/shared/{token_val}")
    assert resp.status_code == 200
    assert resp.json()["data"]["title"] is not None

    # Unshare
    resp = await client.post(f"/api/conversation/sessions/{sid}/unshare", headers=headers)
    assert resp.status_code == 200

    # Verify no longer accessible
    resp = await client.get(f"/api/conversation/shared/{token_val}")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_pin_session(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}
    sid = await _create_session(client, headers)

    # Pin
    resp = await client.post(f"/api/conversation/sessions/{sid}/pin", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["data"]["pinned"] is True

    # Unpin
    resp = await client.post(f"/api/conversation/sessions/{sid}/pin", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["data"]["pinned"] is False


@pytest.mark.asyncio
async def test_tags_update(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}
    sid = await _create_session(client, headers)

    resp = await client.put(
        f"/api/conversation/sessions/{sid}/tags",
        params={"tags": "test, api"},
        headers=headers,
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["tags"] == "test, api"


@pytest.mark.asyncio
async def test_shared_invalid_token(client: AsyncClient):
    resp = await client.get("/api/conversation/shared/nonexistent")
    assert resp.status_code == 404
