from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import AsyncClient


@pytest.fixture
def mock_docker():
    """Mock the async Docker wrapper functions used by container_service."""
    svc = "serv.app.services.container_service"
    api = "serv.app.api.containers"
    with (
        patch(f"{svc}.get_client", return_value=MagicMock()),
        patch(f"{svc}.run_container") as mock_run,
        patch(f"{svc}.get_container") as mock_get,
        patch(f"{svc}.async_start", new_callable=AsyncMock),
        patch(f"{svc}.async_stop", new_callable=AsyncMock),
        patch(f"{svc}.reload_container", new_callable=AsyncMock),
        patch(f"{svc}.exec_create", new_callable=AsyncMock),
        patch(f"{svc}.exec_start", new_callable=AsyncMock),
        patch(f"{svc}.async_remove", new_callable=AsyncMock),
        patch(f"{svc}.list_containers", return_value=[]),
        patch(f"{api}.get_container") as mock_api_get,
        patch(f"{api}.get_container_stats", new_callable=AsyncMock),
        patch(f"{api}.get_container_logs", new_callable=AsyncMock),
        patch(f"{api}.exec_create", new_callable=AsyncMock),
        patch(f"{api}.exec_start", new_callable=AsyncMock),
        patch(f"{api}.reload_container", new_callable=AsyncMock),
    ):
        mock_container = MagicMock()
        mock_container.id = "abc123"
        mock_container.status = "running"
        mock_container.attrs = {"NetworkSettings": {"Ports": {"8000/tcp": [{"HostPort": "32768"}]}}}
        mock_container.labels = {}
        mock_container.logs.return_value = b""
        mock_run.return_value = mock_container
        mock_get.return_value = mock_container
        mock_api_get.return_value = mock_container
        yield {"container": mock_container, "run": mock_run, "get": mock_get}


@pytest.mark.asyncio
async def test_container_status_none(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/status", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"] is None


@pytest.mark.asyncio
async def test_start_and_status(client: AsyncClient, mock_docker):
    token = await _login(client)

    resp = await client.post("/api/containers/start", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["status"] == "running"
    assert data["container_id"] == "abc123"

    # Verify status reflects running
    resp2 = await client.get("/api/containers/status", headers={"Authorization": f"Bearer {token}"})
    assert resp2.json()["data"]["status"] == "running"


@pytest.mark.asyncio
async def test_stop_container(client: AsyncClient, mock_docker):
    token = await _login(client)

    # Start
    await client.post("/api/containers/start", headers={"Authorization": f"Bearer {token}"})

    # Stop
    resp = await client.post("/api/containers/stop", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "stopped"


@pytest.mark.asyncio
async def test_unauthorized(client: AsyncClient):
    resp = await client.get("/api/containers/status")
    assert resp.status_code == 401


async def _login(client: AsyncClient):
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]
