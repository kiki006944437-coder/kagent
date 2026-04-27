import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_list_files_empty(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/files", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["path"] == "/"
    assert "entries" in data


@pytest.mark.asyncio
async def test_list_files_path_traversal_blocked(client: AsyncClient):
    token = await _login(client)
    resp = await client.get(
        "/api/containers/files?path=../../../etc", headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["entries"] == []
