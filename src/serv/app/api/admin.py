import os

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.container import Container
from ..models.settings import SystemSetting
from ..models.user import User
from ..services.audit_service import get_logs
from ..services.auth_service import get_current_user, hash_password
from ..services.container_service import (
    get_all_containers,
    health_check_containers,
    remove_container,
)
from ..services.stats_service import get_admin_time_series

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _require_admin(user: User):
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin only")


class CreateUserRequest(BaseModel):
    username: str
    password: str
    is_admin: bool = False


class UpdateUserRequest(BaseModel):
    is_active: bool | None = None
    is_admin: bool | None = None


@router.get("/users")
async def list_users(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    users = result.scalars().all()
    # Pre-fetch containers for all users in one query to avoid N+1
    user_ids = [u.id for u in users]
    c_result = await db.execute(
        select(Container.user_id, Container.status).where(Container.user_id.in_(user_ids))
    )
    container_status_map = {row[0]: row[1] for row in c_result.all()}
    data = []
    for u in users:
        data.append(
            {
                "id": u.id,
                "username": u.username,
                "is_admin": u.is_admin,
                "is_active": u.is_active,
                "container_status": container_status_map.get(u.id, "none"),
                "last_login": u.last_login.isoformat() if u.last_login else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
        )
    return {"code": 0, "data": {"users": data}}


@router.post("/users")
async def create_user(
    req: CreateUserRequest,
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    existing = await db.execute(select(User).where(User.username == req.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already exists")
    user = User(
        username=req.username,
        password_hash=hash_password(req.password),
        is_admin=req.is_admin,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return {"code": 0, "data": {"id": user.id, "username": user.username}}


@router.put("/users/{user_id}")
async def update_user(
    user_id: str,
    req: UpdateUserRequest,
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if req.is_active is not None:
        user.is_active = req.is_active
        if not req.is_active:
            await remove_container(db, user.id)
    if req.is_admin is not None:
        user.is_admin = req.is_admin
    await db.commit()
    return {"code": 0, "message": "User updated"}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    await remove_container(db, user.id)
    await db.delete(user)
    await db.commit()
    return {"code": 0, "message": "User deleted"}


@router.get("/monitoring")
async def monitoring(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    c_result = await db.execute(select(func.count()).select_from(Container))
    containers_total = c_result.scalar() or 0
    c_running = await db.execute(
        select(func.count()).select_from(Container).where(Container.status == "running")
    )
    containers_running = c_running.scalar() or 0
    u_result = await db.execute(select(func.count()).select_from(User))
    users_total = u_result.scalar() or 0
    token_history = await get_admin_time_series(db, "daily")

    return {
        "code": 0,
        "data": {
            "containers_running": containers_running,
            "containers_total": containers_total,
            "max_containers": int(os.environ.get("MAX_USER_CONTAINERS", "2")),
            "users_total": users_total,
            "token_history": token_history,
        },
    }


@router.get("/audit-logs")
async def audit_logs(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    logs = await get_logs(db)
    return {
        "code": 0,
        "data": {
            "logs": [
                {
                    "id": log.id,
                    "user_id": log.user_id,
                    "action": log.action,
                    "detail": log.detail,
                    "ip_address": log.ip_address,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                }
                for log in logs
            ]
        },
    }


@router.get("/containers")
async def list_all_containers(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    containers = await get_all_containers(db)
    return {"code": 0, "data": {"containers": containers}}


@router.post("/containers/{user_id}/stop")
async def admin_stop_container(
    user_id: str,
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    from ..services.container_service import stop_container

    await stop_container(db, user_id)
    return {"code": 0, "message": "Stopped"}


@router.post("/health-check")
async def check_health(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    count = await health_check_containers(db)
    return {"code": 0, "data": {"restarted": count}}


@router.get("/settings")
async def get_settings(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    result = await db.execute(select(SystemSetting).order_by(SystemSetting.key))
    settings = {s.key: s.value for s in result.scalars().all()}
    return {"code": 0, "data": {"settings": settings}}


@router.post("/settings")
async def save_settings(
    data: dict[str, str],
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    for key, value in data.items():
        result = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
        existing = result.scalar_one_or_none()
        if existing:
            existing.value = value
        else:
            db.add(SystemSetting(key=key, value=value))
    await db.commit()
    return {"code": 0, "message": "Saved"}


@router.get("/user-stats")
async def user_stats(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Per-user storage/usage stats for admin monitoring."""
    _require_admin(admin)
    from pathlib import Path

    from ..models.skill import Skill
    from ..models.token_usage import TokenUsage

    result = await db.execute(select(User).order_by(User.created_at.desc()))
    users = result.scalars().all()
    user_ids = [u.id for u in users]

    # Batch-fetch all aggregates in 3 queries (was 3N)
    worker_map: dict[str, int] = {}
    skill_map: dict[str, int] = {}
    token_map: dict[str, int] = {}

    if user_ids:
        w_result = await db.execute(
            select(Container.user_id, func.count())
            .where(Container.user_id.in_(user_ids))
            .group_by(Container.user_id)
        )
        worker_map = {row[0]: row[1] for row in w_result.all()}

        s_result = await db.execute(
            select(Skill.uploaded_by, func.count())
            .where(Skill.uploaded_by.in_(user_ids))
            .group_by(Skill.uploaded_by)
        )
        skill_map = {row[0]: row[1] for row in s_result.all()}

        t_result = await db.execute(
            select(TokenUsage.user_id, func.coalesce(
                func.sum(TokenUsage.input_tokens + TokenUsage.output_tokens), 0
            ))
            .where(TokenUsage.user_id.in_(user_ids))
            .group_by(TokenUsage.user_id)
        )
        token_map = {row[0]: row[1] for row in t_result.all()}

    data_base = Path(os.environ.get("DATA_DIR", "./data"))
    data = []
    for u in users:
        user_dir = data_base / u.id
        storage_bytes = 0
        if user_dir.exists():
            try:
                for f in user_dir.rglob("*"):
                    if f.is_file():
                        storage_bytes += f.stat().st_size
            except OSError:
                pass

        data.append({
            "user_id": u.id,
            "username": u.username,
            "is_admin": u.is_admin,
            "is_active": u.is_active,
            "worker_count": worker_map.get(u.id, 0),
            "skill_count": skill_map.get(u.id, 0),
            "token_total": token_map.get(u.id, 0),
            "storage_bytes": storage_bytes,
            "storage_mb": round(storage_bytes / 1024 / 1024, 1),
        })
    return {"code": 0, "data": {"users": data}}


@router.get("/user-stats/csv")
async def user_stats_csv(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Download per-user stats as CSV."""
    _require_admin(admin)

    resp = await user_stats(admin=admin, db=db)
    users = resp["data"]["users"]

    import csv
    import io

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Username", "Admin", "Active", "Workers", "Skills", "Tokens", "Storage MB"])
    for u in users:
        writer.writerow([
            u["username"], u["is_admin"], u["is_active"],
            u["worker_count"], u["skill_count"], u["token_total"], u["storage_mb"],
        ])

    from fastapi.responses import PlainTextResponse
    return PlainTextResponse(
        output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=k-agent-users.csv"},
    )


# ── Announcement broadcast ────────────────────────────────────────────


class AnnouncementRequest(BaseModel):
    message: str


@router.post("/announce")
async def broadcast_announcement(
    req: AnnouncementRequest,
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Broadcast an announcement to all connected users via WebSocket."""
    _require_admin(admin)
    message = req.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message required")

    # Store in system settings
    existing = await db.execute(select(SystemSetting).where(SystemSetting.key == "announcement"))
    setting = existing.scalar_one_or_none()
    if setting:
        setting.value = message
    else:
        db.add(SystemSetting(key="announcement", value=message))
    await db.commit()

    # Broadcast to all connected users
    from ..services.event_bus import bus

    await bus.broadcast("announcement", message)

    return {"code": 0, "data": {"message": message, "broadcast": True}}


# ── Quota management ──────────────────────────────────────────────────


@router.get("/quotas")
async def get_quotas(
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    result = await db.execute(select(SystemSetting))
    settings = {s.key: s.value for s in result.scalars().all()}
    return {
        "code": 0,
        "data": {
            "max_global_workers": int(settings.get("max_global_workers", "8")),
            "max_user_workers": int(settings.get("max_user_workers", "3")),
            "default_cpu_limit": settings.get("default_cpu_limit", ""),
            "default_mem_limit": settings.get("default_mem_limit", ""),
        },
    }


@router.put("/quotas")
async def update_quotas(
    data: dict[str, str],
    admin: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_admin(admin)
    allowed = {"max_global_workers", "max_user_workers", "default_cpu_limit", "default_mem_limit"}
    for key, value in data.items():
        if key in allowed:
            result = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
            existing = result.scalar_one_or_none()
            if existing:
                existing.value = value
            else:
                db.add(SystemSetting(key=key, value=value))
    await db.commit()
    return {"code": 0, "message": "Quotas updated"}


@router.get("/db-backup")
async def db_backup(
    admin: User = Depends(get_current_user),
):
    """Download a SQLite database backup (admin only)."""
    _require_admin(admin)
    import os

    from fastapi.responses import FileResponse

    db_url = os.environ.get("DATABASE_URL", "sqlite:///./data/app.db")
    db_path = db_url.replace("sqlite:///", "")
    if not os.path.isfile(db_path):
        raise HTTPException(status_code=404, detail=f"Database not found at {db_path}")

    return FileResponse(db_path, filename="k-agent-backup.db", media_type="application/octet-stream")


@router.get("/logs")
async def server_logs(
    lines: int = 200,
    admin: User = Depends(get_current_user),
):
    """View recent server logs (admin only)."""
    _require_admin(admin)
    import os
    log_path = os.environ.get("UVICORN_LOG", "/tmp/uvicorn.log")
    try:
        with open(log_path) as f:
            all_lines = f.readlines()
            recent = "".join(all_lines[-lines:])
        return {"code": 0, "data": {"logs": recent, "total_lines": len(all_lines)}}
    except FileNotFoundError:
        return {"code": 0, "data": {"logs": "No log file found", "total_lines": 0}}
