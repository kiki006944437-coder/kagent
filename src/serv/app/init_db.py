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
            pass
        # Migration: add name column to agent_configs (multi-config support)
        try:
            await conn.execute(text("ALTER TABLE agent_configs ADD COLUMN name VARCHAR(64) NOT NULL DEFAULT 'default'"))
        except Exception:
            pass
        # Migration: add last_active_at to containers
        try:
            await conn.execute(text("ALTER TABLE containers ADD COLUMN last_active_at DATETIME"))
        except Exception:
            pass
        # Migration: add description to containers
        try:
            await conn.execute(text("ALTER TABLE containers ADD COLUMN description VARCHAR(256)"))
        except Exception:
            pass
    async with _get_sessionmaker()() as db:
        await seed_admin(db)
