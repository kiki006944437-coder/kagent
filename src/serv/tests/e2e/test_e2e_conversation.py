"""
E2E multi-turn conversation memory test.

Prerequisites:
    source ~/.store/claude_env.sh
    docker compose --profile e2e up -d
    docker compose exec dev pdm run pytest src/serv/tests/e2e/ -v

Requires: running user container with Claude Code CLI + valid ANTHROPIC_AUTH_TOKEN.
"""

import os

import pytest

pytestmark = pytest.mark.e2e


@pytest.mark.asyncio
async def test_multi_turn_memory():
    """
    Verify Claude remembers previous turns in a conversation.

    1. Send "1+1=?" → expect answer containing "2"
    2. Send "What was my previous question about?" → expect response mentioning "1+1"
    """
    auth_token = os.environ.get("ANTHROPIC_AUTH_TOKEN")
    if not auth_token:
        pytest.skip("ANTHROPIC_AUTH_TOKEN not set — source ~/.store/claude_env.sh first")

    from httpx import ASGITransport, AsyncClient
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

    from serv.app.database import get_db
    from serv.app.main import app
    from serv.app.models.base import Base
    from serv.app.services.auth_service import seed_admin

    # Use in-memory DB for test metadata
    test_engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    test_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

    async with test_session() as db:
        await seed_admin(db)

    async def _override_db():
        async with test_session() as s:
            yield s

    app.dependency_overrides[get_db] = _override_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Login
        resp = await client.post(
            "/api/auth/login", json={"username": "admin", "password": "admin123"}
        )
        assert resp.status_code == 200
        token = resp.json()["data"]["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 2. Configure agent with real credentials
        resp = await client.put(
            "/api/users/me/agent-config",
            headers=headers,
            json={
                "auth_token": auth_token,
                "base_url": os.environ.get(
                    "ANTHROPIC_BASE_URL", "https://api.deepseek.com/anthropic"
                ),
                "model": os.environ.get("ANTHROPIC_MODEL", "deepseek-v4-pro[1m]"),
            },
        )
        assert resp.status_code == 200

        # 3. Start container (requires Docker)
        resp = await client.post("/api/containers/start", headers=headers)
        if resp.status_code != 200:
            pytest.skip("Cannot start container — Docker not available or image not built")

        # Wait for container to be running
        import asyncio

        for _ in range(30):
            resp = await client.get("/api/containers/status", headers=headers)
            if resp.json()["data"] and resp.json()["data"]["status"] == "running":
                break
            await asyncio.sleep(2)
        else:
            pytest.skip("Container did not become running within 60s")

        # 4. First turn: 1+1=?
        resp = await client.post(
            "/api/conversation/send", headers=headers, json={"prompt": "1+1=? Answer in one word."}
        )
        if resp.status_code != 200:
            pytest.skip(f"Claude CLI not available in container: {resp.text}")
        response_1 = resp.json()["data"]["response"]
        assert "2" in response_1, f"Expected '2' in response, got: {response_1[:200]}"

        # 5. Second turn: memory verification
        resp = await client.post(
            "/api/conversation/send",
            headers=headers,
            json={"prompt": "What was my previous question about? Answer in one short sentence."},
        )
        assert resp.status_code == 200
        response_2 = resp.json()["data"]["response"]
        combined = response_2.lower()
        assert (
            "1+1" in combined
            or "1 + 1" in combined
            or "one plus one" in combined
            or "math" in combined
            or "arithmetic" in combined
        ), f"Expected memory of '1+1', got: {response_2[:200]}"

    app.dependency_overrides.clear()
    await test_engine.dispose()
