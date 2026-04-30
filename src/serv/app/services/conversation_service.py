import asyncio
import shlex

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.agent_config import AgentConfig
from ..models.container import Container
from ..services.docker_async import get_container
from ..services.encryption import decrypt


async def send_message(
    db: AsyncSession,
    container: Container,
    prompt: str,
    history: list[dict] | None = None,
) -> str:
    # Get user's agent config for env vars
    user_id = container.user_id
    cfg_result = await db.execute(select(AgentConfig).where(AgentConfig.user_id == user_id))
    cfg = cfg_result.scalar_one_or_none()

    dk_container = await get_container(container.container_id)

    # Build prompt with history context
    full_prompt = prompt
    if history:
        context_parts = []
        for msg in history[-10:]:
            role = msg.get("role", "user")
            content = msg.get("content", "")
            context_parts.append(f"{'User' if role == 'user' else 'Assistant'}: {content}")
        context_parts.append(f"User: {prompt}")
        full_prompt = "\n".join(context_parts)

    cmd = shlex.join(["claude", "-p", full_prompt, "--output-format", "text"])

    # Pass env vars to Claude CLI
    env_vars = {}
    if cfg:
        env_vars["ANTHROPIC_BASE_URL"] = cfg.base_url
        if cfg.auth_token_encrypted:
            env_vars["ANTHROPIC_AUTH_TOKEN"] = decrypt(cfg.auth_token_encrypted)
        env_vars["ANTHROPIC_MODEL"] = cfg.model

    loop = asyncio.get_event_loop()
    try:
        exit_code, output = await loop.run_in_executor(
            None,
            lambda: dk_container.exec_run(
                cmd,
                tty=False,
                stdout=True,
                stderr=True,
                environment=env_vars,
            ),
        )
        result = output.decode("utf-8", errors="replace").strip()
        if exit_code != 0:
            raise RuntimeError(f"Claude CLI exited with {exit_code}: {result[:500]}")
        return result  # type: ignore[no-any-return]
    except Exception as e:
        raise RuntimeError(f"Failed to invoke Claude CLI: {e}")
