import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_token_stats_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/stats/tokens", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["period"] == "daily"
    assert resp.json()["data"]["points"] == []


@pytest.mark.asyncio
async def test_token_stats_hourly(client: AsyncClient):
    token = await _login(client)
    resp = await client.get(
        "/api/stats/tokens?period=hourly", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["period"] == "hourly"


@pytest.mark.asyncio
async def test_token_summary_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get(
        "/api/stats/tokens/summary", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["today"]["total"] == 0
    assert data["this_week"]["total"] == 0
    assert data["this_month"]["total"] == 0
