import json as _json
import os
import shutil
import tarfile
import tempfile
import time as _time_mod
from collections import defaultdict
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.background import BackgroundTask

from ..database import get_db
from ..models.agent_config import AgentConfig
from ..models.user import User
from ..services.agent_service import config_to_env
from ..services.auth_service import get_current_user
from ..services.container_service import (
    create_container,
    get_container_by_id,
    get_container_status,
    list_user_containers,
    remove_container,
    restart_container,
    start_container,
    stop_container,
    touch_container,
)
from ..services.docker_async import (
    exec_create,
    exec_run,
    exec_start,
    get_container,
    get_container_logs,
    get_container_stats,
)

router = APIRouter(prefix="/api/containers", tags=["containers"])

# ── In-memory resource history cache ──────────────────────────────────

_stats_history: dict[str, list[dict]] = defaultdict(list)
_MAX_HISTORY = 30  # keep last 30 data points per worker


def _record_stats(worker_id: str, cpu: float, mem: float):
    entry = {"ts": int(_time_mod.time()), "cpu": cpu, "mem": mem}
    _stats_history[worker_id].append(entry)
    if len(_stats_history[worker_id]) > _MAX_HISTORY:
        _stats_history[worker_id] = _stats_history[worker_id][-_MAX_HISTORY:]


def _container_to_dict(c) -> dict | None:
    if c is None:
        return None
    return {
        "id": c.id,
        "name": getattr(c, "name", "default"),
        "status": c.status,
        "container_id": c.container_id,
        "port": c.port,
        "image_tag": c.image_tag,
        "description": c.description,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "last_active": c.last_active_at.isoformat() if getattr(c, "last_active_at", None) else None,
        "working_dir": "/work",
        "schedule_enabled": getattr(c, "schedule_enabled", False),
        "schedule_start": getattr(c, "schedule_start", None),
        "schedule_stop": getattr(c, "schedule_stop", None),
        "schedule_days": getattr(c, "schedule_days", None),
    }


# ── Worker list / management ──────────────────────────────────────────


@router.get("/workers/stats")
async def workers_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get CPU/Mem stats for all running workers of the current user."""
    containers = await list_user_containers(db, user.id)
    result = {}
    for c in containers:
        if c.status != "running" or not c.container_id:
            continue
        try:
            dk = await get_container(c.container_id)
            stats = await get_container_stats(dk)
            cs = stats["cpu_stats"]
            ps = stats["precpu_stats"]
            cpu_delta = cs["cpu_usage"]["total_usage"] - ps["cpu_usage"]["total_usage"]
            system_delta = cs.get("system_cpu_usage", 0) - ps.get("system_cpu_usage", 0)
            cpu_pct = round((cpu_delta / system_delta) * 100, 1) if system_delta > 0 else 0
            mem_usage = round(stats["memory_stats"].get("usage", 0) / 1024 / 1024, 1)
            mem_limit = round(stats["memory_stats"].get("limit", 1) / 1024 / 1024, 1)
            result[c.id] = {"cpu_percent": cpu_pct, "mem_usage_mb": mem_usage, "mem_limit_mb": mem_limit}
            _record_stats(c.id, cpu_pct, mem_usage)
        except Exception:
            result[c.id] = {"cpu_percent": 0, "mem_usage_mb": 0, "mem_limit_mb": 0}
    return {"code": 0, "data": {"stats": result}}


@router.get("/workers/{worker_id}/stats-history")
async def worker_stats_history(
    worker_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get recent CPU/Mem history for a specific worker."""
    c = await get_container_by_id(db, worker_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    history = _stats_history.get(worker_id, [])
    return {"code": 0, "data": {"history": history, "worker_id": worker_id}}


@router.get("/workers")
async def list_workers(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    containers = await list_user_containers(db, user.id)
    workers = []
    for c in containers:
        d = _container_to_dict(c)
        if c.status == "running" and c.container_id:
            try:
                dk = await get_container(c.container_id)
                started = dk.attrs.get("State", {}).get("StartedAt", "")
                if started:
                    from datetime import UTC, datetime, timedelta
                    st = datetime.fromisoformat(started.replace("Z", "+00:00"))
                    delta = datetime.now(UTC) - st
                    if delta > timedelta(0):
                        d["uptime"] = str(delta).split(".")[0]
                # Last active from Docker label
                last_active = dk.labels.get("k-agent-last-active", "")
                if last_active:
                    try:
                        ts = datetime.fromtimestamp(int(last_active), UTC)
                        d["last_active"] = ts.isoformat()
                    except Exception:
                        pass
            except Exception:
                pass
        workers.append(d)
    return {"code": 0, "data": {"workers": workers}}


class CreateWorkerRequest(BaseModel):
    name: str = "default"
    agent_config_id: str | None = None
    env_group: str = "default"
    skill_group: str = "default"
    repo_ids: list[str] | None = None


class ScheduleRequest(BaseModel):
    enabled: bool = False
    start_time: str | None = None  # HH:MM
    stop_time: str | None = None   # HH:MM
    days: str | None = None        # comma-sep: 0=Mon..6=Sun


@router.put("/workers/{worker_id}/schedule")
async def set_worker_schedule(
    worker_id: str,
    req: ScheduleRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await get_container_by_id(db, worker_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    c.schedule_enabled = req.enabled
    c.schedule_start = req.start_time
    c.schedule_stop = req.stop_time
    c.schedule_days = req.days
    await db.commit()
    return {"code": 0, "data": {
        "schedule_enabled": c.schedule_enabled,
        "schedule_start": c.schedule_start,
        "schedule_stop": c.schedule_stop,
        "schedule_days": c.schedule_days,
    }}


@router.put("/workers/{worker_id}/rename")
async def rename_worker(
    worker_id: str,
    data: dict[str, str],
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await get_container_by_id(db, worker_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    new_name = data.get("name", "").strip()
    if not new_name:
        raise HTTPException(status_code=400, detail="Name required")
    c.name = new_name
    if "description" in data:
        c.description = data["description"] or None
    await db.commit()
    return {"code": 0, "data": {"name": new_name, "description": c.description}}


@router.get("/workers/{worker_id}/export")
async def export_worker_config(
    worker_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Export a worker's configuration as a JSON template for sharing."""
    c = await get_container_by_id(db, worker_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    return {
        "code": 0,
        "data": {
            "template": {
                "name": c.name,
                "version": "0.3.0",
                "exported_at": c.created_at.isoformat() if c.created_at else None,
            },
        },
    }


@router.post("/workers")
async def create_worker(
    req: CreateWorkerRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        c = await create_container(
            db, user.id, name=req.name,
            agent_config_name=req.agent_config_id or "default",
            env_group_name=req.env_group,
            skill_group_name=req.skill_group,
            repo_ids=req.repo_ids or [],
        )
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/workers/{worker_id}")
async def delete_worker(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None:
        raise HTTPException(status_code=404, detail="Worker not found")
    await remove_container(db, worker_id)
    return {"code": 0, "message": "Worker deleted"}


async def _resolve_worker(db: AsyncSession, user_id: str, worker_id: str | None):
    """Resolve worker_id or pick the first running worker."""
    if worker_id:
        c = await get_container_by_id(db, worker_id)
        if c is None or c.user_id != user_id:
            raise HTTPException(status_code=404, detail="Worker not found")
        return c
    workers = await list_user_containers(db, user_id)
    for w in workers:
        if w.status == "running":
            return w
    return None


# ── Container operations (worker_id optional, auto-selects first) ─────


@router.get("/stats")
async def container_stats(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None or c.status != "running" or not c.container_id:
        return {"code": 0, "data": None}
    try:
        dk = await get_container(c.container_id)
        stats = await get_container_stats(dk)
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
    worker_id: str | None = None,
    lines: int = 100,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None or c.status != "running" or not c.container_id:
        return {"code": 0, "data": {"logs": "Container not running"}}
    try:
        dk = await get_container(c.container_id)
        logs = await get_container_logs(dk, tail=lines)
        return {"code": 0, "data": {"logs": logs}}
    except Exception as e:
        return {"code": 0, "data": {"logs": f"Error: {e}"}}


@router.get("/status")
async def status(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c and c.status == "running":
        await touch_container(user.id, db)
    return {"code": 0, "data": _container_to_dict(c)}


@router.post("/start")
async def start(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None:
        try:
            c = await create_container(db, user.id)
            return {"code": 0, "data": _container_to_dict(c)}
        except RuntimeError as e:
            raise HTTPException(status_code=500, detail=str(e))
    try:
        c = await start_container(db, c.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/stop")
async def stop(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None:
        raise HTTPException(status_code=404, detail="No worker found")
    try:
        c = await stop_container(db, c.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restart")
async def restart(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None:
        raise HTTPException(status_code=404, detail="No worker found")
    try:
        c = await restart_container(db, c.id)
        return {"code": 0, "data": _container_to_dict(c)}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── File operations (by worker_id) ────────────────────────────────────


def _get_worker_base(user_id: str, worker_name: str = "default") -> Path:
    return Path(f"./data/{user_id}/{worker_name}")


def _resolve_worker_path(base: Path, path: str) -> Path | None:
    target = (base / path.lstrip("/")).resolve()
    if not str(target).startswith(str(base.resolve())):
        return None
    return target


@router.get("/files")
async def list_files(
    worker_id: str | None = None,
    path: str = "/",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    base.mkdir(parents=True, exist_ok=True)
    target = _resolve_worker_path(base, path)
    if target is None:
        return {"code": 0, "data": {"path": path, "entries": []}}
    try:
        entries = []
        for entry in sorted(target.iterdir()):
            try:
                stat = entry.stat()
                entries.append({
                    "name": entry.name,
                    "type": "directory" if entry.is_dir() else "file",
                    "size": stat.st_size if entry.is_file() else 0,
                    "modified": stat.st_mtime,
                })
            except OSError:
                pass
        return {"code": 0, "data": {"path": path, "entries": entries}}
    except OSError:
        return {"code": 0, "data": {"path": path, "entries": []}}


@router.get("/files/read")
async def read_file(
    path: str,
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    target = _resolve_worker_path(base, path)
    if target is None:
        return {"code": 1003, "message": "Path traversal blocked"}
    if not target.is_file():
        return {"code": 1003, "message": "Not a file"}
    try:
        content = target.read_text(encoding="utf-8", errors="replace")
        if len(content) > 50000:
            content = content[:50000] + "\n... (truncated)"
        return {"code": 0, "data": {"path": path, "content": content, "size": target.stat().st_size}}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


class WriteFileRequest(BaseModel):
    path: str
    content: str


@router.post("/files/write")
async def write_file(
    req: WriteFileRequest,
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    target = _resolve_worker_path(base, req.path)
    if target is None:
        return {"code": 1003, "message": "Path traversal blocked"}
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(req.content, encoding="utf-8")
        return {"code": 0, "data": {"path": req.path, "size": target.stat().st_size}}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


@router.post("/files/upload")
async def upload_file(
    file: UploadFile,
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    path: str = "/",
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    fname = file.filename or "uploaded_file"
    target = base / path.lstrip("/") / fname
    resolved = target.resolve()
    if not str(resolved).startswith(str(base.resolve())):
        raise HTTPException(status_code=403, detail="Path traversal blocked")
    resolved.parent.mkdir(parents=True, exist_ok=True)
    content = await file.read()
    resolved.write_bytes(content)
    rel = str(resolved.relative_to(base))
    return {"code": 0, "data": {"path": "/" + rel, "size": len(content)}}


@router.post("/files/rename")
async def rename_file(
    path: str,
    new_name: str,
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    target = _resolve_worker_path(base, path)
    if target is None:
        return {"code": 1003, "message": "Path traversal blocked"}
    try:
        target.rename(target.parent / new_name)
        return {"code": 0, "message": "Renamed"}
    except OSError as e:
        return {"code": 5000, "message": str(e)}


@router.delete("/files/delete")
async def delete_file(
    path: str,
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    target = _resolve_worker_path(base, path)
    if target is None:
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
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    c = await _resolve_worker(db, user.id, worker_id)
    base = _get_worker_base(user.id, c.name if c else "default")
    target = _resolve_worker_path(base, path)
    if target is None:
        raise HTTPException(status_code=403, detail="Path traversal blocked")
    if not target.exists():
        raise HTTPException(status_code=404, detail="Not found")
    if target.is_file():
        return FileResponse(str(target), filename=target.name, media_type="application/octet-stream")

    tmp = tempfile.mktemp(suffix=".tar.gz")
    with tarfile.open(tmp, "w:gz") as tar:
        tar.add(str(target), arcname=target.name)
    return FileResponse(
        tmp, filename=f"{target.name}.tar.gz", media_type="application/gzip",
        background=BackgroundTask(os.unlink, tmp),
    )


# ── Bulk operations ───────────────────────────────────────────────────


class BulkRequest(BaseModel):
    worker_ids: list[str]


@router.post("/bulk/start")
async def bulk_start(
    req: BulkRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results = []
    for wid in req.worker_ids:
        try:
            c = await get_container_by_id(db, wid)
            if c is None or c.user_id != user.id:
                results.append({"worker_id": wid, "status": "error", "detail": "Not found"})
                continue
            c = await start_container(db, wid)
            results.append({"worker_id": wid, "status": c.status, "name": c.name})
        except RuntimeError as e:
            results.append({"worker_id": wid, "status": "error", "detail": str(e)})
    return {"code": 0, "data": {"results": results}}


@router.post("/bulk/stop")
async def bulk_stop(
    req: BulkRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results = []
    for wid in req.worker_ids:
        try:
            c = await get_container_by_id(db, wid)
            if c is None or c.user_id != user.id:
                results.append({"worker_id": wid, "status": "error", "detail": "Not found"})
                continue
            c = await stop_container(db, wid)
            results.append({"worker_id": wid, "status": c.status, "name": c.name})
        except RuntimeError as e:
            results.append({"worker_id": wid, "status": "error", "detail": str(e)})
    return {"code": 0, "data": {"results": results}}


@router.post("/bulk/delete")
async def bulk_delete(
    req: BulkRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results = []
    for wid in req.worker_ids:
        try:
            c = await get_container_by_id(db, wid)
            if c is None or c.user_id != user.id:
                results.append({"worker_id": wid, "status": "error", "detail": "Not found"})
                continue
            await remove_container(db, wid)
            results.append({"worker_id": wid, "status": "deleted"})
        except RuntimeError as e:
            results.append({"worker_id": wid, "status": "error", "detail": str(e)})
    return {"code": 0, "data": {"results": results}}


# ── Idle timeout ──────────────────────────────────────────────────────


@router.get("/idle-timeout")
async def idle_timeout(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return remaining time before idle auto-stop for the current worker."""
    c = await _resolve_worker(db, user.id, worker_id)
    if c is None or c.status != "running":
        return {"code": 0, "data": {"remaining_minutes": 0, "message": "No running worker"}}

    # Read idle timeout setting (default 60 minutes)
    from ..models.settings import SystemSetting

    timeout_result = await db.execute(
        select(SystemSetting).where(SystemSetting.key == "idle_timeout_minutes")
    )
    timeout_setting = timeout_result.scalar_one_or_none()
    idle_minutes = int(timeout_setting.value) if timeout_setting and timeout_setting.value else 60

    # Calculate remaining time based on last_active_at
    from datetime import UTC, datetime

    if c.last_active_at:
        elapsed = datetime.now(UTC) - c.last_active_at.replace(tzinfo=UTC)
        elapsed_min = int(elapsed.total_seconds() / 60)
        remaining = max(0, idle_minutes - elapsed_min)
    else:
        remaining = idle_minutes

    return {
        "code": 0,
        "data": {
            "remaining_minutes": remaining,
            "idle_timeout_minutes": idle_minutes,
            "warning": remaining <= 5 and remaining > 0,
            "message": f"Idle timeout in {remaining} min — interact to keep alive"
            if remaining <= 5 and remaining > 0 else "",
        },
    }


# ── Worker Templates ──────────────────────────────────────────────────


class CreateTemplateRequest(BaseModel):
    worker_id: str
    name: str
    description: str | None = None


@router.get("/templates")
async def list_templates(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from ..models.template import WorkerTemplate

    result = await db.execute(
        select(WorkerTemplate)
        .where(WorkerTemplate.user_id == user.id)
        .order_by(WorkerTemplate.name)
    )
    templates = [
        {"id": t.id, "name": t.name, "description": t.description,
         "created_at": t.created_at.isoformat() if t.created_at else None}
        for t in result.scalars().all()
    ]
    return {"code": 0, "data": {"templates": templates}}


@router.post("/templates")
async def save_template(
    req: CreateTemplateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from ..models.template import WorkerTemplate

    c = await get_container_by_id(db, req.worker_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")

    import json as _json
    config = _json.dumps(_container_to_dict(c))
    tmpl = WorkerTemplate(user_id=user.id, name=req.name, description=req.description, config_json=config)
    db.add(tmpl)
    await db.commit()
    await db.refresh(tmpl)
    return {"code": 0, "data": {"id": tmpl.id, "name": tmpl.name}}


@router.get("/templates/{template_id}")
async def get_template(
    template_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from ..models.template import WorkerTemplate

    result = await db.execute(
        select(WorkerTemplate).where(WorkerTemplate.id == template_id, WorkerTemplate.user_id == user.id)
    )
    tmpl = result.scalar_one_or_none()
    if tmpl is None:
        raise HTTPException(status_code=404, detail="Template not found")
    import json as _json
    return {"code": 0, "data": {"id": tmpl.id, "name": tmpl.name, "config": _json.loads(tmpl.config_json)}}


@router.delete("/templates/{template_id}")
async def delete_template(
    template_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from ..models.template import WorkerTemplate

    result = await db.execute(
        select(WorkerTemplate).where(WorkerTemplate.id == template_id, WorkerTemplate.user_id == user.id)
    )
    tmpl = result.scalar_one_or_none()
    if tmpl is None:
        raise HTTPException(status_code=404, detail="Template not found")
    await db.delete(tmpl)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


# ── Settings sync ─────────────────────────────────────────────────────


@router.post("/write-settings-json")
async def write_settings_json(
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Write agent config env vars to ~/.claude/settings.json in the worker container."""
    c = await get_container_status(db, worker_id)
    if c is None or c.user_id != user.id or c.status != "running" or not c.container_id:
        raise HTTPException(status_code=400, detail="Worker container not running")

    cfg_result = await db.execute(select(AgentConfig).where(AgentConfig.user_id == user.id))
    cfg = cfg_result.scalar_one_or_none()
    env_vars = config_to_env(cfg) if cfg else {}
    settings = {"env": env_vars}
    settings_json = _json.dumps(settings, indent=2)

    import base64

    encoded = base64.b64encode(settings_json.encode()).decode()
    script = (
        f"mkdir -p /root/.claude /work/.claude && "
        f"echo {encoded} | base64 -d > /root/.claude/settings.json && "
        f"cp /root/.claude/settings.json /work/.claude/settings.json"
    )
    try:
        exec_result = await exec_create(
            c.container_id, ["/bin/sh", "-c", script],
        )
        await exec_start(exec_result["Id"])
        return {"code": 0, "data": {"written": True, "env_count": len(env_vars)}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/git-status")
async def git_status(
    path: str = ".",
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get git status from the worker container workspace."""
    c = await get_container_status(db, worker_id)
    if c is None or c.user_id != user.id or c.status != "running" or not c.container_id:
        raise HTTPException(status_code=400, detail="Worker container not running")
    try:
        output = await exec_run(
            ["/bin/sh", "-c", f"cd /work && git status --porcelain 2>/dev/null | head -100"],
            c.container_id,
        )
        files = []
        for line in output.strip().split("\n"):
            line = line.strip()
            if not line:
                continue
            st = line[:2].strip()
            fname = line[3:].strip()
            if fname:
                files.append({"status": st, "file": fname})
        return {"code": 0, "data": {"files": files, "branch": ""}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/grep")
async def grep_code(
    q: str,
    path: str = ".",
    worker_id: str | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Search file contents inside the worker container using grep."""
    c = await get_container_status(db, worker_id)
    if c is None or c.user_id != user.id or c.status != "running" or not c.container_id:
        raise HTTPException(status_code=400, detail="Worker container not running")

    import shlex

    safe_q = shlex.quote(q)
    safe_path = shlex.quote(path)
    cmd = f"grep -rnI --color=never -m 30 '{safe_q}' {safe_path} 2>/dev/null | head -50"
    try:
        output = await exec_run(["/bin/sh", "-c", cmd], c.container_id)
        lines = []
        for line in output.split("\n"):
            line = line.strip()
            if not line:
                continue
            parts = line.split(":", 2)
            if len(parts) >= 3:
                lines.append({"file": parts[0], "line": int(parts[1]) if parts[1].isdigit() else parts[1], "content": parts[2].strip()[:200]})
        return {"code": 0, "data": {"results": lines[:50], "query": q}}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


