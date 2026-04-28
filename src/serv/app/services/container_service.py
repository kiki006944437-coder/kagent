import os
from pathlib import Path

import docker
from docker.errors import DockerException, NotFound
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.container import Container

USER_IMAGE = os.environ.get("USER_CONTAINER_IMAGE", "stock_agent-dev:latest")
DATA_BASE = Path(os.environ.get("DATA_DIR", "./data"))
DOCKER_SOCK = "/var/run/docker.sock"
DEFAULT_CPU_LIMIT = os.environ.get("CONTAINER_CPU_LIMIT", "1.0")
DEFAULT_MEM_LIMIT = os.environ.get("CONTAINER_MEM_LIMIT", "2g")
IDLE_TIMEOUT = int(os.environ.get("CONTAINER_IDLE_TIMEOUT", "3600"))


def _get_docker() -> docker.DockerClient:
    return docker.from_env()


async def create_container(db: AsyncSession, user_id: str) -> Container:
    client = _get_docker()
    data_dir = DATA_BASE / user_id
    data_dir.mkdir(parents=True, exist_ok=True)

    try:
        import time
        dk_container = client.containers.run(
            image=USER_IMAGE,
            command="sleep infinity",
            detach=True,
            mem_limit=DEFAULT_MEM_LIMIT,
            nano_cpus=int(float(DEFAULT_CPU_LIMIT) * 1e9),
            volumes={
                str(data_dir.resolve()): {"bind": "/data", "mode": "rw"},
                DOCKER_SOCK: {"bind": "/var/run/docker.sock", "mode": "rw"},
            },
            labels={
                "stock-agent-user": user_id,
                "stock-agent-last-active": str(int(time.time())),
            },
            remove=True,
            ports={"8000/tcp": None},
        )
        dk_container.reload()
        port = None
        ports = dk_container.attrs.get("NetworkSettings", {}).get("Ports", {})
        if "8000/tcp" in ports and ports["8000/tcp"]:
            port = int(ports["8000/tcp"][0]["HostPort"])

        container = Container(
            user_id=user_id,
            container_id=dk_container.id,
            status="running",
            port=port,
            image_tag=USER_IMAGE,
        )
        db.add(container)
        await db.commit()
        await db.refresh(container)
        return container
    except DockerException as e:
        container = Container(user_id=user_id, status="error")
        db.add(container)
        await db.commit()
        raise RuntimeError(f"Docker error: {e}")


async def start_container(db: AsyncSession, user_id: str) -> Container:
    result = await db.execute(select(Container).where(Container.user_id == user_id))
    container = result.scalar_one_or_none()

    if container is None:
        return await create_container(db, user_id)

    # Remove failed/error entries, retry fresh
    if container.status == "error" or not container.container_id:
        await db.delete(container)
        await db.commit()
        return await create_container(db, user_id)

    if container.status == "running":
        return container

    client = _get_docker()
    try:
        dk_container = client.containers.get(container.container_id)
        dk_container.start()
        dk_container.reload()
        container.status = "running"
        container.port = (
            dk_container.attrs.get("NetworkSettings", {})
            .get("Ports", {})
            .get("8000/tcp", [{}])[0]
            .get("HostPort")
        )
        await db.commit()
        await db.refresh(container)
        return container
    except NotFound:
        return await create_container(db, user_id)
    except DockerException as e:
        raise RuntimeError(f"Docker error: {e}")


async def stop_container(db: AsyncSession, user_id: str) -> Container:
    result = await db.execute(select(Container).where(Container.user_id == user_id))
    container = result.scalar_one_or_none()
    if container is None or container.status != "running":
        return container or Container(user_id=user_id, status="stopped")

    client = _get_docker()
    try:
        dk_container = client.containers.get(container.container_id)
        dk_container.stop(timeout=10)
        container.status = "stopped"
        container.port = None
        await db.commit()
        await db.refresh(container)
        return container
    except NotFound:
        container.status = "stopped"
        container.container_id = None
        await db.commit()
        return container
    except DockerException as e:
        raise RuntimeError(f"Docker error: {e}")


async def restart_container(db: AsyncSession, user_id: str) -> Container:
    await stop_container(db, user_id)
    return await start_container(db, user_id)


async def get_container_status(db: AsyncSession, user_id: str) -> Container | None:
    result = await db.execute(select(Container).where(Container.user_id == user_id))
    return result.scalar_one_or_none()


async def touch_container(user_id: str) -> None:
    """Update last-active timestamp on the container."""
    import time
    client = _get_docker()
    try:
        containers = client.containers.list(
            filters={"label": f"stock-agent-user={user_id}"}
        )
        for c in containers:
            c.labels["stock-agent-last-active"] = str(int(time.time()))
    except DockerException:
        pass


async def health_check_containers(db: AsyncSession) -> int:
    """Check all containers, restart crashed ones. Returns count restarted."""
    client = _get_docker()
    restarted = 0
    try:
        all_containers = client.containers.list(
            filters={"label": "stock-agent-user"}
        )
        for c in all_containers:
            if c.status == "exited" or c.status == "dead":
                c.start()
                restarted += 1
                user_id = c.labels.get("stock-agent-user", "")
                result = await db.execute(
                    select(Container).where(Container.user_id == user_id)
                )
                container = result.scalar_one_or_none()
                if container:
                    container.status = "running"
        await db.commit()
    except DockerException:
        pass
    return restarted


async def stop_idle_containers(db: AsyncSession) -> int:
    """Stop containers idle longer than IDLE_TIMEOUT. Returns count stopped."""
    import time
    client = _get_docker()
    now = int(time.time())
    stopped = 0
    try:
        all_containers = client.containers.list(
            filters={"label": "stock-agent-user"}
        )
        for c in all_containers:
            last_active = int(c.labels.get("stock-agent-last-active", "0"))
            if now - last_active > IDLE_TIMEOUT:
                c.stop(timeout=10)
                stopped += 1
                user_id = c.labels.get("stock-agent-user", "")
                result = await db.execute(
                    select(Container).where(Container.user_id == user_id)
                )
                container = result.scalar_one_or_none()
                if container:
                    container.status = "stopped"
                    container.port = None
        await db.commit()
    except DockerException:
        pass
    return stopped


async def remove_container(db: AsyncSession, user_id: str) -> None:
    result = await db.execute(select(Container).where(Container.user_id == user_id))
    container = result.scalar_one_or_none()
    if container is None:
        return

    if container.container_id:
        client = _get_docker()
        try:
            dk_container = client.containers.get(container.container_id)
            dk_container.stop(timeout=5)
            dk_container.remove(force=True)
        except (NotFound, DockerException):
            pass

    await db.delete(container)
    await db.commit()
