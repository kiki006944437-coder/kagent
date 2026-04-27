from unittest.mock import MagicMock, patch

import pytest
from httpx import AsyncClient


@pytest.fixture
def mock_docker():
    with patch("serv.app.services.container_service.docker.from_env") as mock:
        client = MagicMock()
        mock.return_value = client
        yield client


@pytest.mark.asyncio
async def test_container_status_none(client: AsyncClient):
    token = await _login(client)
    resp = await client.get("/api/containers/status", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"] is None


@pytest.mark.asyncio
async def test_start_and_status(client: AsyncClient, mock_docker):
    token = await _login(client)

    # Setup mock container
    mock_container = MagicMock()
    mock_container.id = "abc123"
    mock_container.attrs = {"NetworkSettings": {"Ports": {"8000/tcp": [{"HostPort": "32768"}]}}}
    mock_docker.containers.run.return_value = mock_container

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

    mock_container = MagicMock()
    mock_container.id = "abc123"
    mock_container.attrs = {"NetworkSettings": {"Ports": {"8000/tcp": [{"HostPort": "32768"}]}}}
    mock_docker.containers.run.return_value = mock_container
    mock_docker.containers.get.return_value = mock_container

    # Start
    await client.post("/api/containers/start", headers={"Authorization": f"Bearer {token}"})

    # Stop
    resp = await client.post("/api/containers/stop", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "stopped"
    mock_container.stop.assert_called_once()


@pytest.mark.asyncio
async def test_unauthorized(client: AsyncClient):
    resp = await client.get("/api/containers/status")
    assert resp.status_code == 401


async def _login(client: AsyncClient) -> str:
    resp = await client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return resp.json()["data"]["access_token"]
