import logging
import os
from datetime import UTC
from pathlib import Path

from docker.errors import DockerException, NotFound
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.container import Container
from .docker_async import (
    exec_create,
    exec_start,
    get_client,
    get_container,
    list_containers,
    reload_container,
    run_container,
)
from .docker_async import (
    remove_container as async_remove,
)
from .docker_async import (
    start_container as async_start,
)
from .docker_async import (
    stop_container as async_stop,
)

logger = logging.getLogger("container_service")

USER_IMAGE = os.environ.get("USER_CONTAINER_IMAGE", "k-agent-dev:latest")
DATA_BASE = Path(os.environ.get("DATA_DIR", "./data"))
DOCKER_SOCK = "/var/run/docker.sock"


async def _inject_startup_config(
    container_id: str, user_id: str,
    agent_config_name: str, env_group_name: str,
    skill_group_name: str, repo_ids: list[str],
) -> None:
    """Post-start: write settings.json, deploy skills, set env vars."""
    import base64
    import json as _json

    from sqlalchemy import select as _select

    from ..database import _get_sessionmaker

    sm = _get_sessionmaker()
    async with sm() as db:
        # 1. Write ~/.claude/settings.json from agent config
        from ..models.agent_config import AgentConfig
        from ..services.agent_service import config_to_env

        cfg_result = await db.execute(
            _select(AgentConfig).where(
                AgentConfig.user_id == user_id, AgentConfig.name == agent_config_name,
            )
        )
        cfg = cfg_result.scalar_one_or_none()
        if cfg:
            env_vars = config_to_env(cfg)
            settings = {"env": env_vars}
            settings_json = _json.dumps(settings, indent=2)
            encoded = base64.b64encode(settings_json.encode()).decode()
            script = (
                f"mkdir -p /root/.claude /work/.claude && "
                f"echo {encoded} | base64 -d > /root/.claude/settings.json && "
                f"cp /root/.claude/settings.json /work/.claude/settings.json"
            )
            try:
                exec_result = await exec_create(
                    container_id, ["/bin/sh", "-c", script],
                )
                await exec_start(exec_result["Id"])
            except Exception as e:
                logger.warning(f"settings.json injection failed: {e}")

        # 2. Inject env vars from env group
        from ..models.env_group import EnvGroup

        e_result = await db.execute(
            _select(EnvGroup).where(
                EnvGroup.user_id == user_id, EnvGroup.name == env_group_name,
            )
        )
        env_group = e_result.scalar_one_or_none()
        if env_group:
            vars_dict = _json.loads(env_group.vars_json) if env_group.vars_json else {}
            if vars_dict:
                try:
                    # Write env vars to /work/.env for sourcing
                    env_file = "\n".join(f"export {k}={shlex_quote(v)}" for k, v in vars_dict.items())
                    encoded_env = base64.b64encode(env_file.encode()).decode()
                    script = (
                        f"echo {encoded_env} | base64 -d > /work/.env && "
                        f"echo {encoded_env} | base64 -d >> /root/.bashrc"
                    )
                    exec_result = await exec_create(
                        container_id, ["/bin/sh", "-c", script],
                    )
                    await exec_start(exec_result["Id"])
                except Exception as e:
                    logger.warning(f"env injection failed: {e}")

        # 3. Deploy skills to ~/.claude/skills/
        if skill_group_name:
            from ..models.skill import Skill, SkillGroup

            sg_result = await db.execute(
                _select(SkillGroup).where(
                    SkillGroup.user_id == user_id, SkillGroup.name == skill_group_name,
                )
            )
            skill_group = sg_result.scalar_one_or_none()
            if skill_group:
                skill_ids = _json.loads(skill_group.skill_ids) if skill_group.skill_ids else []
                if skill_ids:
                    s_result = await db.execute(_select(Skill).where(Skill.id.in_(skill_ids)))
                    skills = s_result.scalars().all()
                    skills_dir = Path(os.environ.get("DATA_DIR", "./data")) / "skills"
                    for skill in skills:
                        src = skills_dir / skill.sha256[:2] / skill.sha256
                        if not src.exists():
                            continue
                        encoded = base64.b64encode(src.read_bytes()).decode()
                        script = (
                            f"mkdir -p /work/.claude/skills/{skill.name} /root/.claude/skills/{skill.name} && "
                            f"echo {encoded} | base64 -d | tar xz -C /work/.claude/skills/{skill.name} && "
                            f"cp -r /work/.claude/skills/{skill.name}/* /root/.claude/skills/{skill.name}/"
                        )
                        try:
                            exec_result = await exec_create(
                                container_id, ["/bin/sh", "-c", script],
                            )
                            await exec_start(exec_result["Id"])
                        except Exception as e:
                            logger.warning(f"skill deploy failed for {skill.name}: {e}")

        # 4. Clone repos to /work/<repo_name>
        if repo_ids:
            from ..models.repo import Repo, RepoAuth

            for repo_id in repo_ids:
                r_result = await db.execute(
                    _select(Repo).where(Repo.id == repo_id, Repo.user_id == user_id)
                )
                repo = r_result.scalar_one_or_none()
                if not repo or repo.status not in ("ok", "readonly"):
                    continue

                q_url = shlex_quote(repo.url)
                q_branch = shlex_quote(repo.branch)
                q_name = shlex_quote(repo.name)
                clone_cmd = f"git clone --depth {repo.clone_depth} --branch {q_branch}"
                if repo.auth_id:
                    a_result = await db.execute(_select(RepoAuth).where(RepoAuth.id == repo.auth_id))
                    auth = a_result.scalar_one_or_none()
                    if auth and auth.auth_type == "ssh" and auth.ssh_private_key:
                        from ..services.encryption import decrypt
                        ssh_key = decrypt(auth.ssh_private_key)
                        key_encoded = base64.b64encode(ssh_key.encode()).decode()
                        setup_script = (
                            f"mkdir -p /root/.ssh && "
                            f"echo {key_encoded} | base64 -d > /root/.ssh/deploy_key && "
                            f"chmod 600 /root/.ssh/deploy_key && "
                            f"GIT_SSH_COMMAND='ssh -i /root/.ssh/deploy_key -o StrictHostKeyChecking=accept-new' "
                            f"{clone_cmd} {q_url} /work/{q_name}"
                        )
                    elif auth and auth.auth_type == "http_token" and auth.http_token:
                        from ..services.encryption import decrypt
                        token = decrypt(auth.http_token)
                        token_encoded = base64.b64encode(token.encode()).decode()
                        setup_script = (
                            f"git clone --depth {repo.clone_depth} --branch {q_branch} "
                            f"https://$(echo {token_encoded} | base64 -d)@$(echo {q_url} | sed 's|https://||') /work/{q_name}"
                        )
                    else:
                        setup_script = f"{clone_cmd} {q_url} /work/{q_name}"
                else:
                    setup_script = f"{clone_cmd} {q_url} /work/{q_name}"

                try:
                    exec_result = await exec_create(
                        container_id, ["/bin/sh", "-c", setup_script],
                    )
                    await exec_start(exec_result["Id"])
                except Exception as e:
                    logger.warning(f"repo clone failed for {repo.name}: {e}")


def shlex_quote(s: str) -> str:
    """Simple shell quoting."""
    return "'" + s.replace("'", "'\"'\"'") + "'"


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


async def create_container(
    db: AsyncSession, user_id: str, name: str = "default",
    agent_config_name: str = "default", env_group_name: str = "default",
    skill_group_name: str = "default", repo_ids: list[str] | None = None,
) -> Container:
    # Check quotas from admin settings
    from sqlalchemy import select as _sel

    from ..models.settings import SystemSetting

    # Per-user quota
    user_result = await db.execute(_sel(SystemSetting).where(SystemSetting.key == "max_user_workers"))
    user_setting = user_result.scalar_one_or_none()
    max_user = int(user_setting.value) if user_setting and user_setting.value else 3

    user_running = await _count_user_running(db, user_id)
    if user_running >= max_user:
        raise RuntimeError(
            f"Per-user worker limit reached — {user_running}/{max_user}. "
            f"Stop an existing worker first."
        )

    # Global quota
    global_running = await db.execute(
        select(func.count()).select_from(Container).where(Container.status == "running")
    )
    global_count = global_running.scalar() or 0
    global_result = await db.execute(_sel(SystemSetting).where(SystemSetting.key == "max_global_workers"))
    global_setting = global_result.scalar_one_or_none()
    max_global = int(global_setting.value) if global_setting and global_setting.value else 8

    if global_count >= max_global:
        raise RuntimeError(
            f"Global worker limit reached — {global_count}/{max_global}. "
            f"Contact admin to increase capacity."
        )

    client = await get_client()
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

        # Read CPU/Mem limits from admin settings
        cpu_limit = None
        mem_limit = None
        cpu_result = await db.execute(_sel(SystemSetting).where(SystemSetting.key == "default_cpu_limit"))
        mem_result = await db.execute(_sel(SystemSetting).where(SystemSetting.key == "default_mem_limit"))
        cpu_setting = cpu_result.scalar_one_or_none()
        mem_setting = mem_result.scalar_one_or_none()
        if cpu_setting and cpu_setting.value:
            cpu_limit = float(cpu_setting.value)
        if mem_setting and mem_setting.value:
            mem_limit = mem_setting.value

        run_kwargs: dict = {
            "image": USER_IMAGE,
            "command": "sleep infinity",
            "detach": True,
            "working_dir": "/work",
            "volumes": {
                str(work_dir.resolve()): {"bind": "/work", "mode": "rw"},
                DOCKER_SOCK: {"bind": "/var/run/docker.sock", "mode": "rw"},
            },
            "labels": {
                "k-agent-user": user_id,
                "k-agent-worker": name,
                "k-agent-last-active": str(int(time.time())),
            },
            "ports": {"8000/tcp": None},
        }
        if cpu_limit:
            run_kwargs["nano_cpus"] = int(cpu_limit * 1e9)  # Docker uses nano CPUs
        if mem_limit:
            run_kwargs["mem_limit"] = mem_limit

        dk_container = await run_container(**run_kwargs)
        await reload_container(dk_container)

        # Check if container actually came up (brief delay for init)
        import time as _t
        _t.sleep(0.5)
        await reload_container(dk_container)
        if dk_container.status not in ("running", "created"):
            # Capture logs for diagnostics
            try:
                logs = dk_container.logs(tail=50).decode("utf-8", errors="replace")
            except Exception:
                logs = "(unavailable)"
            try:
                dk_container.remove(force=True)
            except Exception:
                pass
            raise RuntimeError(f"Container failed to start (status={dk_container.status}). Logs:\n{logs[-500:]}")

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

        # Audit log for worker creation
        try:
            from ..services.audit_service import log_action
            from ..services.event_bus import bus

            await log_action(db, user_id, "worker.created", f"Worker {name} created")
            await bus.publish(user_id, "worker.created", f"Worker {name} created", {"name": name, "status": "running"})
        except Exception:
            pass

        # Post-start injection: settings.json + skills + env
        try:
            await _inject_startup_config(
                dk_container.id, user_id, agent_config_name,
                env_group_name, skill_group_name, repo_ids or [],
            )
        except Exception:
            pass  # Non-fatal: worker is running even if injection fails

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

    try:
        if container.container_id:
            dk_container = await get_container(container.container_id)
            await async_start(dk_container)
            await reload_container(dk_container)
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
        # Audit log
        try:
            from ..services.audit_service import log_action
            from ..services.event_bus import bus

            await log_action(db, container.user_id, "worker.started", f"Worker {container.name} started")
            await bus.publish(container.user_id, "worker.started", f"Worker {container.name} started", {"name": container.name, "status": "running"})
        except Exception:
            pass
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

    try:
        dk_container = await get_container(container.container_id)
        await async_stop(dk_container, timeout=10)
        container.status = "stopped"
        container.port = None
        await db.commit()
        await db.refresh(container)
        # Audit log
        try:
            from ..services.audit_service import log_action
            from ..services.event_bus import bus

            await log_action(db, container.user_id, "worker.stopped", f"Worker {container.name} stopped")
            await bus.publish(container.user_id, "worker.stopped", f"Worker {container.name} stopped", {"name": container.name, "status": "stopped"})
        except Exception:
            pass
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
    # Pre-fetch all users in one query to avoid N+1
    user_ids = list({c.user_id for c in containers})
    user_map: dict[str, str] = {}
    if user_ids:
        u_result = await db.execute(select(User.id, User.username).where(User.id.in_(user_ids)))
        user_map = {row[0]: row[1] for row in u_result.all()}
    data = []
    for c in containers:
        username = user_map.get(c.user_id, "unknown")
        uptime = None
        if c.status == "running" and c.container_id:
            try:
                dk = await get_container(c.container_id)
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
                "username": username,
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


async def touch_container(user_id: str, db: AsyncSession | None = None) -> None:
    """Update last-active timestamp on the container (DB bulk update + Docker label)."""
    import time
    from datetime import UTC, datetime

    # Update DB with bulk UPDATE (no SELECT+loop)
    if db:
        from sqlalchemy import update as _update
        await db.execute(
            _update(Container)
            .where(Container.user_id == user_id, Container.status == "running")
            .values(last_active_at=datetime.now(UTC))
        )
        await db.commit()

    # Update Docker labels (best effort)
    try:
        containers = await list_containers(filters={"label": f"k-agent-user={user_id}"})
        for c in containers:
            try:
                c.labels["k-agent-last-active"] = str(int(time.time()))
            except Exception:
                pass
    except DockerException:
        pass


async def health_check_containers(db: AsyncSession) -> int:
    """Check all containers, restart crashed ones. Returns count restarted."""
    restarted = 0
    try:
        all_containers = await list_containers(filters={"label": "k-agent-user"})
        for c in all_containers:
            if c.status == "exited" or c.status == "dead":
                await async_start(c)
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
        try:
            dk_container = await get_container(container.container_id)
            await async_stop(dk_container, timeout=5)
            await async_remove(dk_container)
        except (NotFound, DockerException):
            pass

    await db.delete(container)
    await db.commit()
