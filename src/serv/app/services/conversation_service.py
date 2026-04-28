import asyncio
import shlex

import docker
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.container import Container


async def send_message(
    db: AsyncSession,
    container: Container,
    prompt: str,
    history: list[dict] | None = None,
) -> str:
    client = docker.from_env()
    dk_container = client.containers.get(container.container_id)

    # Build prompt with history context for multi-turn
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

    loop = asyncio.get_event_loop()
    try:
        exit_code, output = await loop.run_in_executor(
            None,
            lambda: dk_container.exec_run(cmd, tty=False, stdout=True, stderr=True),
        )
        result = output.decode("utf-8", errors="replace").strip()
        if exit_code != 0:
            raise RuntimeError(f"Claude CLI exited with {exit_code}: {result[:500]}")
        return result  # type: ignore[no-any-return]
    except Exception as e:
        raise RuntimeError(f"Failed to invoke Claude CLI: {e}")
