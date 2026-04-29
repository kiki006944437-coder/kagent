import os
from datetime import UTC
from pathlib import Path

import docker
from docker.errors import DockerException, NotFound
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.container import Container

USER_IMAGE = os.environ.get("USER_CONTAINER_IMAGE", "k-agent-dev:latest")
DATA_BASE = Path(os.environ.get("DATA_DIR", "./data"))
DOCKER_SOCK = "/var/run/docker.sock"
MAX_USER_CONTAINERS = int(os.environ.get("MAX_USER_CONTAINERS", "5"))


def _get_docker() -> docker.DockerClient:
    return docker.from_env()


async def _count_user_running(db: AsyncSession, user_id: str) -> int:
    result = await db.execute(
        select(func.count()).select_from(Container).where(
            Container.user_id == user_id, Container.status == "running"
        )
    )
    return result.scalar() or 0


async def list_user_containers(db: AsyncSession, user_id: str) -> list[Container]:
    result = await db.execute(
        select(Container).where(Container.user_id == user_id).order_by(Container.created_at.desc())
    )
    return list(result.scalars().all())


async def get_container_by_id(db: AsyncSession, container_id: str) -> Container | None:
    result = await db.execute(select(Container).where(Container.id == container_id))
    return result.scalar_one_or_none()


async def create_container(db: AsyncSession, user_id: str, name: str = "default") -> Container:
    # Check per-user quota
    running_count = await _count_user_running(db, user_id)
    if running_count >= MAX_USER_CONTAINERS:
        raise RuntimeError(
            f"Worker limit reached — {running_count} worker(s) already running "
            f"(max {MAX_USER_CONTAINERS}). Stop an existing worker first."
        )

    client = _get_docker()
    work_dir = DATA_BASE / user_id / name / "work"
    work_dir.mkdir(parents=True, exist_ok=True)
    readme = work_dir / "README.md"
    if not readme.exists():
        readme.write_text(
            "# Welcome to K-Agent\n\n"
            f"Worker: {name}\n\n"
            "Your workspace is ready.\n\n"
            "- Files persist across restarts.\n"
            "- Q&A tab: chat with Claude.\n"
            "- Dev Mode: advanced editing.\n"
            "- Terminal: shell access.\n"
        )

    try:
        import time

        dk_container = client.containers.run(
            image=USER_IMAGE,
            command="sleep infinity",
            detach=True,
            working_dir="/work",
            volumes={
                str(work_dir.resolve()): {"bind": "/work", "mode": "rw"},
                DOCKER_SOCK: {"bind": "/var/run/docker.sock", "mode": "rw"},
            },
            labels={
                "k-agent-user": user_id,
                "k-agent-worker": name,
                "k-agent-last-active": str(int(time.time())),
            },
            ports={"8000/tcp": None},
        )
        dk_container.reload()
        port = None
        ports = dk_container.attrs.get("NetworkSettings", {}).get("Ports", {})
        if "8000/tcp" in ports and ports["8000/tcp"]:
            port = int(ports["8000/tcp"][0]["HostPort"])

        container = Container(
            user_id=user_id,
            name=name,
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
        container = Container(user_id=user_id, name=name, status="error")
        db.add(container)
        await db.commit()
        raise RuntimeError(f"Docker error: {e}")


async def start_container(db: AsyncSession, container_id: str) -> Container:
    container = await get_container_by_id(db, container_id)
    if container is None:
        raise RuntimeError("Worker not found")

    if container.status == "running":
        return container

    client = _get_docker()
    try:
        if container.container_id:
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
        else:
            # Re-create if Docker container is gone
            return await create_container(db, container.user_id, container.name)
        await db.commit()
        await db.refresh(container)
        return container
    except NotFound:
        return await create_container(db, container.user_id, container.name)
    except DockerException as e:
        raise RuntimeError(f"Docker error: {e}")


async def stop_container(db: AsyncSession, container_id: str) -> Container:
    container = await get_container_by_id(db, container_id)
    if container is None:
        raise RuntimeError("Worker not found")
    if container.status != "running":
        return container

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


async def restart_container(db: AsyncSession, container_id: str) -> Container:
    await stop_container(db, container_id)
    return await start_container(db, container_id)


async def get_container_status(db: AsyncSession, container_id: str) -> Container | None:
    return await get_container_by_id(db, container_id)


async def get_all_containers(db: AsyncSession) -> list[dict]:
    """Admin: get all container statuses with username."""
    from ..models.user import User

    result = await db.execute(select(Container).order_by(Container.created_at.desc()))
    containers = result.scalars().all()
    data = []
    for c in containers:
        u_result = await db.execute(select(User).where(User.id == c.user_id))
        user = u_result.scalar_one_or_none()
        uptime = None
        if c.status == "running" and c.container_id:
            try:
                client = _get_docker()
                dk = client.containers.get(c.container_id)
                started = dk.attrs.get("State", {}).get("StartedAt", "")
                if started:
                    from datetime import datetime

                    st = datetime.fromisoformat(started.replace("Z", "+00:00"))
                    delta = datetime.now(UTC) - st
                    uptime = str(delta).split(".")[0]
            except Exception:
                pass
        data.append(
            {
                "id": c.id,
                "user_id": c.user_id,
                "username": user.username if user else "unknown",
                "name": c.name,
                "status": c.status,
                "container_id": c.container_id,
                "port": c.port,
                "image_tag": c.image_tag,
                "uptime": uptime,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
        )
    return data


async def touch_container(user_id: str) -> None:
    """Update last-active timestamp on the container."""
    import time

    client = _get_docker()
    try:
        containers = client.containers.list(filters={"label": f"k-agent-user={user_id}"})
        for c in containers:
            c.labels["k-agent-last-active"] = str(int(time.time()))
    except DockerException:
        pass


async def health_check_containers(db: AsyncSession) -> int:
    """Check all containers, restart crashed ones. Returns count restarted."""
    client = _get_docker()
    restarted = 0
    try:
        all_containers = client.containers.list(filters={"label": "k-agent-user"})
        for c in all_containers:
            if c.status == "exited" or c.status == "dead":
                c.start()
                restarted += 1
                user_id = c.labels.get("k-agent-user", "")
                worker_name = c.labels.get("k-agent-worker", "default")
                result = await db.execute(
                    select(Container).where(
                        Container.user_id == user_id, Container.name == worker_name
                    )
                )
                container = result.scalar_one_or_none()
                if container:
                    container.status = "running"
        await db.commit()
    except DockerException:
        pass
    return restarted


async def remove_container(db: AsyncSession, worker_id: str) -> None:
    container = await get_container_by_id(db, worker_id)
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
