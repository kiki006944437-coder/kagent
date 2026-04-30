"""Tests for prompt snippets CRUD API."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_snippets_list_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/snippets", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["snippets"] == []


@pytest.mark.asyncio
async def test_snippets_create_and_list(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Create
    resp = await client.post("/api/snippets", json={"name": "Test Snippet", "content": "Hello world"}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["data"]["name"] == "Test Snippet"

    # List
    resp = await client.get("/api/snippets", headers=headers)
    assert resp.status_code == 200
    snippets = resp.json()["data"]["snippets"]
    assert len(snippets) >= 1
    assert snippets[0]["name"] == "Test Snippet"


@pytest.mark.asyncio
async def test_snippets_delete(client: AsyncClient):
    token = await _login(client)
    headers = {"Authorization": f"Bearer {token}"}

    # Create
    resp = await client.post("/api/snippets", json={"name": "To Delete", "content": "x"}, headers=headers)
    sid = resp.json()["data"]["id"]

    # Delete
    resp = await client.delete(f"/api/snippets/{sid}", headers=headers)
    assert resp.status_code == 200

    # Verify deleted
    resp = await client.get("/api/snippets", headers=headers)
    snippets = resp.json()["data"]["snippets"]
    assert not any(s["id"] == sid for s in snippets)


@pytest.mark.asyncio
async def test_snippets_unauthorized(client: AsyncClient):
    resp = await client.get("/api/snippets")
    assert resp.status_code == 401
