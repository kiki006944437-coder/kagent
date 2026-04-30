import pytest
from httpx import AsyncClient


async def _login(client: AsyncClient):
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]


@pytest.mark.asyncio
async def test_list_users(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/admin/users", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    users = resp.json()["data"]["users"]
    assert len(users) >= 1
    assert users[0]["username"] == "admin"


@pytest.mark.asyncio
async def test_create_user(client: AsyncClient):
    token = await _login(client)
    resp = await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "testuser", "password": "test123"},
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["username"] == "testuser"


@pytest.mark.asyncio
async def test_create_duplicate_user(client: AsyncClient):
    token = await _login(client)
    await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "dup", "password": "test123"},
    )
    resp = await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "dup", "password": "test123"},
    )
    assert resp.status_code == 400


@pytest.mark.asyncio
async def test_disable_user(client: AsyncClient):
    token = await _login(client)
    # Create user first
    await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "tobedisabled", "password": "test123"},
    )
    # Get user list to find ID
    resp = await client.get("/api/admin/users", headers={"Authorization": f"Bearer {token}"})
    user = [u for u in resp.json()["data"]["users"] if u["username"] == "tobedisabled"][0]
    # Disable
    resp = await client.put(
        f"/api/admin/users/{user['id']}",
        headers={"Authorization": f"Bearer {token}"},
        json={"is_active": False},
    )
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_monitoring(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/admin/monitoring", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert "users_total" in data
    assert "containers_running" in data


@pytest.mark.asyncio
async def test_non_admin_cannot_access(client: AsyncClient):
    token = await _login(client)
    # Create non-admin user
    await client.post(
        "/api/admin/users",
        headers={"Authorization": f"Bearer {token}"},
        json={"username": "normal", "password": "test123", "is_admin": False},
    )
    # Login as normal user
    resp = await client.post("/api/auth/login", json={"username": "normal", "password": "test123"})
    normal_token = resp.json()["data"]["access_token"]
    # Try to access admin endpoint
    resp = await client.get("/api/admin/users", headers={"Authorization": f"Bearer {normal_token}"})
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_get_settings(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/admin/settings", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_get_quotas(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/admin/quotas", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_announcement_broadcast(client: AsyncClient):
    token = await _login(client)
    resp = await client.post(
        "/api/admin/announce",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "Test broadcast"},
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["broadcast"] is True


@pytest.mark.asyncio
async def test_user_stats(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/admin/user-stats", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "users" in resp.json()["data"]
