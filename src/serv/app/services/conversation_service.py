import asyncio
import json
import os
import shlex

import docker
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.container import Container


async def send_message(
    db: AsyncSession,
    container: Container,
    prompt: str,
    system_prompt: str | None = None,
) -> str:
    client = docker.from_env()
    dk_container = client.containers.get(container.container_id)

    # Build Claude CLI command
    cmd_parts = ["claude", "-p", prompt]
    if system_prompt:
        cmd_parts = ["claude", "-p", prompt, "--system-prompt", system_prompt]
    cmd_parts.append("--output-format")
    cmd_parts.append("text")

    cmd = shlex.join(cmd_parts)

    loop = asyncio.get_event_loop()
    try:
        exit_code, output = await loop.run_in_executor(
            None,
            lambda: dk_container.exec_run(cmd, tty=False, stdout=True, stderr=True),
        )
        result = output.decode("utf-8", errors="replace").strip()
        if exit_code != 0:
            raise RuntimeError(f"Claude CLI exited with {exit_code}: {result[:500]}")
        return result
    except Exception as e:
        raise RuntimeError(f"Failed to invoke Claude CLI: {e}")


async def multi_turn_conversation(
    db: AsyncSession,
    container: Container,
    messages: list[str],
) -> list[str]:
    responses = []
    context = ""
    for msg in messages:
        full_prompt = f"{context}\nUser: {msg}" if context else msg
        response = await send_message(db, container, full_prompt)
        responses.append(response)
        context = response[-2000:] if len(response) > 2000 else response
    return responses
