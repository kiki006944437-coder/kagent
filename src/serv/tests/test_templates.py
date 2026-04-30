"""Tests for worker templates API."""

import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_templates_list_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/templates", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["templates"] == []


@pytest.mark.asyncio
async def test_templates_not_found(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/templates/nonexistent", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_templates_delete_not_found(client: AsyncClient):
    token = await _login(client)
    resp = await client.delete("/api/containers/templates/nonexistent", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_templates_unauthorized(client: AsyncClient):
    resp = await client.get("/api/containers/templates")
    assert resp.status_code == 401
