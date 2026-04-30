import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient) -> str:
    r = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return r.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_repo_list_empty(client: AsyncClient):
    t = await _login(client)
    r = await client.get("/api/repo/list", headers={"Authorization": f"Bearer {t}"})
    assert r.status_code == 200
    assert "repos" in r.json()["data"]


@pytest.mark.asyncio
async def test_repo_auth_list_empty(client: AsyncClient):
    t = await _login(client)
    r = await client.get("/api/repo/auth", headers={"Authorization": f"Bearer {t}"})
    assert r.status_code == 200
    assert "auths" in r.json()["data"]


@pytest.mark.asyncio
async def test_repo_create_and_delete(client: AsyncClient):
    t = await _login(client)
    h = {"Authorization": f"Bearer {t}"}
    r = await client.post("/api/repo/create", json={
        "name": "test-repo", "url": "https://github.com/test/test.git",
    }, headers=h)
    assert r.status_code == 200
    rid = r.json()["data"]["id"]
    r = await client.delete(f"/api/repo/{rid}", headers=h)
    assert r.status_code == 200
