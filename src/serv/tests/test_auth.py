import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["code"] == 0


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    resp = await client.post(
        "/api/auth/login",
        json={
            "username": "admin",
            "password": "admin123",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["code"] == 0
    assert "access_token" in data["data"]
    assert "refresh_token" in data["data"]


@pytest.mark.asyncio
async def test_login_bad_password(client: AsyncClient):
    resp = await client.post(
        "/api/auth/login",
        json={
            "username": "admin",
            "password": "wrong",
        },
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me(client: AsyncClient):
    resp = await client.post(
        "/api/auth/login",
        json={
            "username": "admin",
            "password": "admin123",
        },
    )
    token = resp.json()["data"]["access_token"]
    resp2 = await client.get("/api/users/me", headers={"Authorization": f"Bearer {token}"})
    assert resp2.status_code == 200
    data = resp2.json()
    assert data["data"]["username"] == "admin"
    assert data["data"]["is_admin"] is True


@pytest.mark.asyncio
async def test_protected_route_no_token(client: AsyncClient):
    resp = await client.get("/api/users/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token(client: AsyncClient):
    resp = await client.post(
        "/api/auth/login",
        json={
            "username": "admin",
            "password": "admin123",
        },
    )
    refresh_token = resp.json()["data"]["refresh_token"]
    resp2 = await client.post(
        "/api/auth/refresh",
        json={
            "refresh_token": refresh_token,
        },
    )
    assert resp2.status_code == 200
    assert "access_token" in resp2.json()["data"]


@pytest.mark.asyncio
async def test_logout(client: AsyncClient):
    resp = await client.post(
        "/api/auth/login",
        json={
            "username": "admin",
            "password": "admin123",
        },
    )
    token = resp.json()["data"]["access_token"]
    resp2 = await client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert resp2.status_code == 200


@pytest.mark.asyncio
async def test_change_password(client: AsyncClient):
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    token = resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = await client.post("/api/auth/change-password", json={
        "old_password": "admin123", "new_password": "newpass123",
    }, headers=headers)
    assert resp.status_code == 200
    # Change back
    await client.post("/api/auth/change-password", json={
        "old_password": "newpass123", "new_password": "admin123",
    }, headers=headers)
