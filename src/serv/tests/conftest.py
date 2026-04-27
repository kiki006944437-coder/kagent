import os
import tempfile
from typing import AsyncGenerator

import pytest

# Override before any app imports
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["ENCRYPTION_KEY_PATH"] = os.path.join(tempfile.gettempdir(), "test-fernet.key")

from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

from serv.app.config import settings
from serv.app.database import get_db
from serv.app.models.base import Base
from serv.app.main import app
from serv.app.services.auth_service import seed_admin


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    # Set up in-memory DB
    test_engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    test_session = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

    async with test_session() as db:
        await seed_admin(db)

    # Override the dependency
    async def _override_get_db():
        async with test_session() as session:
            try:
                yield session
            finally:
                await session.close()

    app.dependency_overrides[get_db] = _override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await test_engine.dispose()
