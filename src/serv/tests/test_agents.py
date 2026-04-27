import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_list_drivers(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/agents/drivers", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    drivers = resp.json()["data"]["drivers"]
    assert len(drivers) == 3
    names = [d["name"] for d in drivers]
    assert "claude" in names
    assert "qwen" in names
    assert "kimi" in names


@pytest.mark.asyncio
async def test_get_default_config(client: AsyncClient):
    token = await _login(client)
    resp = await client.get(
        "/api/users/me/agent-config", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["driver"] == "claude"
    assert data["auth_token_set"] is False
    assert data["compress_threshold"] == 30


@pytest.mark.asyncio
async def test_update_config(client: AsyncClient):
    token = await _login(client)
    resp = await client.put(
        "/api/users/me/agent-config",
        headers={"Authorization": f"Bearer {token}"},
        json={"compress_threshold": 50, "auth_token": "sk-test-token"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["compress_threshold"] == 50
    assert data["auth_token_set"] is True


@pytest.mark.asyncio
async def test_update_config_partial(client: AsyncClient):
    token = await _login(client)
    resp = await client.put(
        "/api/users/me/agent-config",
        headers={"Authorization": f"Bearer {token}"},
        json={"effort_level": "min"},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["effort_level"] == "min"
    # Other fields unchanged
    assert data["driver"] == "claude"


@pytest.mark.asyncio
async def test_claude_driver_available(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/agents/drivers", headers={"Authorization": f"Bearer {token}"})
    claude = [d for d in resp.json()["data"]["drivers"] if d["name"] == "claude"][0]
    assert claude["available"] is True
    assert "ANTHROPIC_AUTH_TOKEN" in claude["env_vars"]


@pytest.mark.asyncio
async def test_qwen_driver_not_available(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/agents/drivers", headers={"Authorization": f"Bearer {token}"})
    qwen = [d for d in resp.json()["data"]["drivers"] if d["name"] == "qwen"][0]
    assert qwen["available"] is False
