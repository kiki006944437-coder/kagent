from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..drivers.registry import get_driver
from ..models.agent_config import AgentConfig
from ..services.encryption import decrypt, encrypt


async def get_config(db: AsyncSession, user_id: str, name: str = "default") -> AgentConfig | None:
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.user_id == user_id, AgentConfig.name == name)
    )
    return result.scalar_one_or_none()


async def list_user_configs(db: AsyncSession, user_id: str) -> list[AgentConfig]:
    result = await db.execute(
        select(AgentConfig).where(AgentConfig.user_id == user_id).order_by(AgentConfig.name)
    )
    return list(result.scalars().all())


async def get_or_create_config(db: AsyncSession, user_id: str, name: str = "default") -> AgentConfig:
    config = await get_config(db, user_id, name)
    if config is None:
        driver = get_driver("claude")
        defaults = driver.default_env() if driver else {}
        config = AgentConfig(
            user_id=user_id,
            name=name,
            driver="claude",
            base_url=defaults.get("ANTHROPIC_BASE_URL", "https://api.deepseek.com/anthropic"),
            model=defaults.get("ANTHROPIC_MODEL", "deepseek-v4-pro[1m]"),
            opus_model=defaults.get("ANTHROPIC_DEFAULT_OPUS_MODEL", "deepseek-v4-pro[1m]"),
            sonnet_model=defaults.get("ANTHROPIC_DEFAULT_SONNET_MODEL", "deepseek-v4-pro[1m]"),
            haiku_model=defaults.get("ANTHROPIC_DEFAULT_HAIKU_MODEL", "deepseek-v4-flash"),
            subagent_model=defaults.get("CLAUDE_CODE_SUBAGENT_MODEL", "deepseek-v4-flash"),
            effort_level=defaults.get("CLAUDE_CODE_EFFORT_LEVEL", "max"),
        )
        db.add(config)
        await db.commit()
        await db.refresh(config)
    return config


async def update_config(db: AsyncSession, user_id: str, data: dict, name: str = "default") -> AgentConfig:
    config = await get_or_create_config(db, user_id, name)

    field_map = {
        "driver": "driver",
        "base_url": "base_url",
        "model": "model",
        "opus_model": "opus_model",
        "sonnet_model": "sonnet_model",
        "haiku_model": "haiku_model",
        "subagent_model": "subagent_model",
        "effort_level": "effort_level",
        "compress_threshold": "compress_threshold",
    }

    for key, col in field_map.items():
        if key in data and data[key] is not None:
            setattr(config, col, data[key])

    if "auth_token" in data and data["auth_token"] is not None and data["auth_token"] != "":
        config.auth_token_encrypted = encrypt(data["auth_token"])

    await db.commit()
    await db.refresh(config)
    return config


async def delete_config(db: AsyncSession, user_id: str, name: str) -> None:
    if name == "default":
        raise ValueError("Cannot delete default config")
    config = await get_config(db, user_id, name)
    if config:
        await db.delete(config)
        await db.commit()


def config_to_response(config: AgentConfig) -> dict:
    return {
        "id": config.id,
        "name": config.name,
        "driver": config.driver,
        "base_url": config.base_url,
        "auth_token_set": config.auth_token_encrypted is not None,
        "model": config.model,
        "opus_model": config.opus_model,
        "sonnet_model": config.sonnet_model,
        "haiku_model": config.haiku_model,
        "subagent_model": config.subagent_model,
        "effort_level": config.effort_level,
        "compress_threshold": config.compress_threshold,
    }


def config_to_env(config: AgentConfig) -> dict[str, str]:
    env = {
        "ANTHROPIC_BASE_URL": config.base_url,
        "ANTHROPIC_MODEL": config.model,
        "ANTHROPIC_DEFAULT_OPUS_MODEL": config.opus_model,
        "ANTHROPIC_DEFAULT_SONNET_MODEL": config.sonnet_model,
        "ANTHROPIC_DEFAULT_HAIKU_MODEL": config.haiku_model,
        "CLAUDE_CODE_SUBAGENT_MODEL": config.subagent_model,
        "CLAUDE_CODE_EFFORT_LEVEL": config.effort_level,
    }
    if config.auth_token_encrypted:
        env["ANTHROPIC_AUTH_TOKEN"] = decrypt(config.auth_token_encrypted)
    return env
