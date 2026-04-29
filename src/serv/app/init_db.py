"""Database initialization: create tables, migrate, and seed admin user."""

from sqlalchemy import text

from .database import _get_engine, _get_sessionmaker
from .models.base import Base
from .services.auth_service import seed_admin


async def init_db() -> None:
    engine = _get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Migration: add name column to containers if missing (multi-worker support)
        try:
            await conn.execute(text("ALTER TABLE containers ADD COLUMN name VARCHAR(64) NOT NULL DEFAULT 'default'"))
        except Exception:
            pass  # Column already exists
    async with _get_sessionmaker()() as db:
        await seed_admin(db)
