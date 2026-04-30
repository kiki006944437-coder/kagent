"""Async Docker SDK wrapper — runs blocking Docker calls in a thread pool."""

import asyncio
from typing import Any

import docker as _docker
from docker.models.containers import Container as DockerContainer

_client: _docker.DockerClient | None = None
_executor = None


def _get_executor():
    global _executor
    if _executor is None:
        _executor = asyncio.get_event_loop().run_in_executor
    return _executor


async def get_client() -> _docker.DockerClient:
    global _client
    if _client is None:
        _client = _docker.from_env()
    return _client


async def run_container(**kwargs) -> DockerContainer:
    client = await get_client()
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: client.containers.run(**kwargs)
    )


async def get_container(container_id: str) -> DockerContainer:
    client = await get_client()
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: client.containers.get(container_id)
    )


async def list_containers(**filters) -> list[DockerContainer]:
    client = await get_client()
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: client.containers.list(**filters)
    )


async def start_container(dk: DockerContainer) -> None:
    await asyncio.get_event_loop().run_in_executor(None, dk.start)


async def stop_container(dk: DockerContainer, timeout: int = 10) -> None:
    await asyncio.get_event_loop().run_in_executor(None, lambda: dk.stop(timeout=timeout))


async def remove_container(dk: DockerContainer, force: bool = True) -> None:
    await asyncio.get_event_loop().run_in_executor(None, lambda: dk.remove(force=force))


async def reload_container(dk: DockerContainer) -> None:
    await asyncio.get_event_loop().run_in_executor(None, dk.reload)


async def get_container_stats(dk: DockerContainer, stream: bool = False) -> dict[str, Any]:
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: dk.stats(stream=stream)
    )


async def get_container_logs(dk: DockerContainer, tail: int = 100, timestamps: bool = True) -> str:
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: dk.logs(tail=tail, timestamps=timestamps).decode("utf-8", errors="replace")
    )


async def exec_create(
    dk: DockerContainer, cmd: list[str], workdir: str = "/work"
) -> dict[str, Any]:
    client = await get_client()
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: client.api.exec_create(dk.id, cmd, workdir=workdir)
    )


async def exec_start(exec_id: str) -> str:
    client = await get_client()
    return await asyncio.get_event_loop().run_in_executor(
        None, lambda: client.api.exec_start(exec_id)
    )


async def exec_run(cmd: list[str], container_id: str) -> str:
    """Create exec, start it, return output."""
    ec = await exec_create(container_id, cmd)
    return await exec_start(ec["Id"])
