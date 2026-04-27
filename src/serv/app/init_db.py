"""Database initialization: create tables and seed admin user."""

from .database import _get_engine, _get_sessionmaker
from .models.base import Base
from .services.auth_service import seed_admin


async def init_db() -> None:
    engine = _get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with _get_sessionmaker()() as db:
        await seed_admin(db)
