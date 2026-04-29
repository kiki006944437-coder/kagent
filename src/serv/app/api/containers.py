import os
import shutil
import tarfile
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.background import BackgroundTask

from ..database import get_db
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.container_service import (
    get_container_status,
    restart_container,
    start_container,
    stop_container,
    touch_container,
)

router = APIRouter(prefix="/api/containers", tags=["containers"])


@router.get("/stats")
async def container_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await get_container_status(db, user.id)
    if c is None or c.status != "running" or not c.container_id:
        return {"code": 0, "data": None}
    try:
        import docker

        client = docker.from_env()
        dk = client.containers.get(c.container_id)
        stats = dk.stats(stream=False)
        cs = stats["cpu_stats"]
        ps = stats["precpu_stats"]
        cpu_delta = cs["cpu_usage"]["total_usage"] - ps["cpu_usage"]["total_usage"]
        system_delta = cs["system_cpu_usage"] - ps["system_cpu_usage"]
        cpu_percent = (cpu_delta / system_delta) * 100 if system_delta > 0 else 0
        mem_usage = stats["memory_stats"].get("usage", 0)
        mem_limit = stats["memory_stats"].get("limit", 1)
        mem_percent = (mem_usage / mem_limit) * 100 if mem_limit > 0 else 0
        return {
            "code": 0,
            "data": {
                "cpu_percent": round(cpu_percent, 1),
                "mem_usage_mb": round(mem_usage / 1024 / 1024, 1),
                "mem_limit_mb": round(mem_limit / 1024 / 1024, 1),
                "mem_percent": round(mem_percent, 1),
            },
        }
    except Exception:
        return {"code": 0, "data": None}


@router.get("/logs")
async def container_logs(
    lines: int = 100,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await get_container_status(db, user.id)
    if c is None or c.status != "running" or not c.container_id:
        return {"code": 0, "data": {"logs": "Container not running"}}
    try:
        import docker

        client = docker.from_env()
        dk = client.containers.get(c.container_id)
        logs = dk.logs(tail=lines, timestamps=True).decode("utf-8", errors="replace")
        return {"code": 0, "data": {"logs": logs}}
    except Exception as e:
        return {"code": 0, "data": {"logs": f"Error: {e}"}}


@router.post("/write-settings-json")
async def write_settings_json(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Write agent config env vars to ~/.claude/settings.json in the user's container."""
    c = await get_container_status(db, user.id)
    if c is None or c.status != "running" or not c.container_id:
        raise HTTPException(status_code=400, detail="Container not running")

    from ..models.agent_config import AgentConfig
    from ..services.agent_service import config_to_env
    from ..services.encryption import decrypt
    from sqlalchemy import select

    cfg_result = await db.execute(select(AgentConfig).where(AgentConfig.user_id == user.id))
    cfg = cfg_result.scalar_one_or_none()

    env_vars = config_to_env(cfg) if cfg else {}

    # Build settings.json content
    import json as _json
    settings = {
        "env": env_vars,
    }
    settings_json = _json.dumps(settings, indent=2)

    # Write via docker exec
    import docker
    import base64
    client = docker.from_env()
    # Base64-encode to safely pass JSON through shell
    encoded = base64.b64encode(settings_json.encode()).decode()
    script = f"mkdir -p /root/.claude /work/.claude && echo {encoded} | base64 -d > /root/.claude/settings.json && cp /root/.claude/settings.json /work/.claude/settings.json"
    try:
        exec_id = client.api.exec_create(
            c.container_id,
            ["/bin/sh", "-c", script],
            workdir="/work",
        )["Id"]
        client.api.exec_start(exec_id)
        return {"code": 0, "data": {"written": True, "env_count": len(env_vars)}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _container_to_dict(c) -> dict | None:
    if c is None:
        return None
    return {
        "status": c.status,
        "container_id": c.container_id,
        "port": c.port,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "max_containers": int(os.environ.get("MAX_USER_CONTAINERS", "2")),
        "working_dir": "/work",
    }


@router.get("/status")
async def status(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    c = await get_container_status(db, user.id)
    if c and c.status == "running":
        await touch_container(user.id)
    return {"code": 0, "data": _container_to_dict(c)}


@router.post("/start")
async def start(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await start_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/stop")
async def stop(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await stop_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restart")
async def restart(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    try:
        c = await restart_container(db, user.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/files")
async def list_files(
    path: str = "/",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Use ./data/{user_id} as base
    base = Path(f"./data/{user.id}")
    base.mkdir(parents=True, exist_ok=True)
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return {"code": 0, "data": {"path": path, "entries": []}}
    try:
        entries = []
        for entry in sorted(target.iterdir()):
            try:
                stat = entry.stat()
                entries.append(
                    {
                        "name": entry.name,
                        "type": "directory" if entry.is_dir() else "file",
                        "size": stat.st_size if entry.is_file() else 0,
                        "modified": stat.st_mtime,
                    }
                )
            except OSError:
                pass
        return {"code": 0, "data": {"path": path, "entries": entries}}
    except OSError:
        return {"code": 0, "data": {"path": path, "entries": []}}


@router.get("/files/read")
async def read_file(
    path: str,
    user: User = Depends(get_current_user),
):
    base = Path(f"./data/{user.id}")
    base.mkdir(parents=True, exist_ok=True)
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return {"code": 1003, "message": "Path traversal blocked"}
    if not target.is_file():
        return {"code": 1003, "message": "Not a file"}
    try:
        content = target.read_text(encoding="utf-8", errors="replace")
        if len(content) > 50000:
            content = content[:50000] + "\n... (truncated)"
        sz = target.stat().st_size
        return {"code": 0, "data": {"path": path, "content": content, "size": sz}}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


class WriteFileRequest(BaseModel):
    path: str
    content: str


@router.post("/files/write")
async def write_file(
    req: WriteFileRequest,
    user: User = Depends(get_current_user),
):
    path = req.path
    content = req.content
    base = Path(f"./data/{user.id}")
    base.mkdir(parents=True, exist_ok=True)
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return {"code": 1003, "message": "Path traversal blocked"}
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        return {"code": 0, "data": {"path": path, "size": target.stat().st_size}}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


@router.post("/files/upload")
async def upload_file(
    file: UploadFile,
    user: User = Depends(get_current_user),
    path: str = "/",
):
    base = Path(f"./data/{user.id}")
    fname = file.filename or "uploaded_file"
    target = base / path.lstrip("/") / fname
    resolved = target.resolve()
    if not str(resolved).startswith(str(base.resolve())):
        raise HTTPException(status_code=403)
    resolved.parent.mkdir(parents=True, exist_ok=True)
    content = await file.read()
    resolved.write_bytes(content)
    rel = str(resolved.relative_to(base))
    return {"code": 0, "data": {"path": "/" + rel, "size": len(content)}}


@router.post("/files/rename")
async def rename_file(
    path: str,
    new_name: str,
    user: User = Depends(get_current_user),
):
    base = Path(f"./data/{user.id}")
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return {"code": 1003, "message": "Path traversal blocked"}
    new_target = target.parent / new_name
    try:
        target.rename(new_target)
        return {"code": 0, "message": "Renamed"}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


@router.delete("/files/delete")
async def delete_file(
    path: str,
    user: User = Depends(get_current_user),
):
    base = Path(f"./data/{user.id}")
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return {"code": 1003, "message": "Path traversal blocked"}
    try:
        if target.is_dir():
            shutil.rmtree(target)
        else:
            target.unlink()
        return {"code": 0, "message": "Deleted"}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


@router.get("/files/download")
async def download_file(
    path: str,
    user: User = Depends(get_current_user),
):
    base = Path(f"./data/{user.id}")
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        raise HTTPException(status_code=403, detail="Path traversal blocked")
    if not target.exists():
        raise HTTPException(status_code=404, detail="Not found")

    if target.is_file():
        return FileResponse(
            str(target), filename=target.name, media_type="application/octet-stream"
        )

    tmp = tempfile.mktemp(suffix=".tar.gz")
    with tarfile.open(tmp, "w:gz") as tar:
        tar.add(str(target), arcname=target.name)

    return FileResponse(
        tmp,
        filename=f"{target.name}.tar.gz",
        media_type="application/gzip",
        background=BackgroundTask(os.unlink, tmp),
    )
