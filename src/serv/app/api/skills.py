import hashlib
import json
import os
import tarfile
import tempfile
import zipfile
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.skill import Skill, SkillGroup
from ..models.user import User
from ..services.auth_service import get_current_user

router = APIRouter(prefix="/api/skills", tags=["skills"])
SKILLS_DIR = Path(os.environ.get("DATA_DIR", "./data")) / "skills"


class SaveGroupRequest(BaseModel):
    name: str
    description: str | None = None
    skill_ids: list[str] = []


# ── Skill storage (upload + CAS) ──────────────────────────────────────


def _store_cas(content: bytes, filename: str) -> tuple[str, str, int]:
    """Store skill content in CAS. Returns (sha256, storage_path, file_count)."""
    sha = hashlib.sha256(content).hexdigest()
    dest = SKILLS_DIR / sha[:2] / sha
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        dest.write_bytes(content)

    # Count files in archive
    file_count = 0
    try:
        if filename.endswith(".tar.gz") or filename.endswith(".tgz"):
            with tarfile.open(fileobj=tempfile.BytesIO(content)) as tf:
                file_count = sum(1 for m in tf.getmembers() if m.isfile())
        elif filename.endswith(".zip"):
            with zipfile.ZipFile(tempfile.BytesIO(content)) as zf:
                file_count = sum(1 for n in zf.namelist() if not n.endswith("/"))
        else:
            file_count = 1
    except Exception:
        file_count = 0

    return sha, str(dest), file_count


@router.post("/upload")
async def upload_skill(
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a skill (zip, tar.gz, or single file). Stored via CAS."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename required")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(content) > 50 * 1024 * 1024:  # 50MB limit
        raise HTTPException(status_code=400, detail="File too large (max 50MB)")

    ext = file.filename.lower()
    if not (ext.endswith(".tar.gz") or ext.endswith(".tgz") or ext.endswith(".zip") or ext.endswith(".md")):
        raise HTTPException(status_code=400, detail="Unsupported format. Use .tar.gz, .zip, or .md")

    sha, _, file_count = _store_cas(content, file.filename)

    # Check if skill with this hash already exists
    existing = await db.execute(select(Skill).where(Skill.sha256 == sha))
    if existing.scalar_one_or_none():
        return {"code": 0, "data": {"sha256": sha, "file_count": file_count, "message": "Skill already exists"}}

    # Extract name from filename
    name = file.filename.rsplit(".", 1)[0]
    if name.endswith(".tar"):
        name = name[:-4]

    skill = Skill(
        name=name, sha256=sha, uploaded_by=user.id,
        description=f"Uploaded: {file.filename}", file_count=file_count,
    )
    db.add(skill)
    await db.commit()
    await db.refresh(skill)
    return {"code": 0, "data": {"id": skill.id, "name": name, "sha256": sha, "file_count": file_count}}


@router.get("/list")
async def list_skills(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Skill).order_by(Skill.created_at.desc()))
    skills = result.scalars().all()
    return {
        "code": 0,
        "data": {
            "skills": [
                {
                    "id": s.id, "name": s.name, "sha256": s.sha256,
                    "description": s.description, "file_count": s.file_count,
                    "created_at": s.created_at.isoformat() if s.created_at else None,
                }
                for s in skills
            ]
        },
    }


@router.delete("/{skill_id}")
async def delete_skill(
    skill_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Skill).where(Skill.id == skill_id, Skill.uploaded_by == user.id))
    s = result.scalar_one_or_none()
    if s is None:
        raise HTTPException(status_code=404, detail="Not found")

    # Remove from groups that reference this skill (filtered by user)
    group_result = await db.execute(
        select(SkillGroup).where(
            SkillGroup.user_id == user.id,
            SkillGroup.skill_ids.like(f'%{skill_id}%'),
        )
    )
    for g in group_result.scalars().all():
        ids = json.loads(g.skill_ids)
        if skill_id in ids:
            ids.remove(skill_id)
            g.skill_ids = json.dumps(ids)

    await db.delete(s)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


# ── Skill groups ──────────────────────────────────────────────────────


@router.get("/groups")
async def list_groups(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SkillGroup).where(SkillGroup.user_id == user.id).order_by(SkillGroup.name)
    )
    groups = result.scalars().all()

    # Ensure default group exists
    if not any(g.name == "default" for g in groups):
        default = SkillGroup(user_id=user.id, name="default",
                             description="Default skills group", skill_ids="[]")
        db.add(default)
        await db.commit()
        groups.insert(0, default)

    return {
        "code": 0,
        "data": {
            "groups": [
                {
                    "id": g.id, "name": g.name, "description": g.description,
                    "skill_ids": json.loads(g.skill_ids),
                    "created_at": g.created_at.isoformat() if g.created_at else None,
                }
                for g in groups
            ]
        },
    }


@router.post("/groups")
async def save_group(
    req: SaveGroupRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SkillGroup).where(SkillGroup.user_id == user.id, SkillGroup.name == req.name)
    )
    g = result.scalar_one_or_none()
    if g is None:
        g = SkillGroup(user_id=user.id, name=req.name, description=req.description,
                       skill_ids=json.dumps(req.skill_ids))
        db.add(g)
    else:
        g.skill_ids = json.dumps(req.skill_ids)
        if req.description is not None:
            g.description = req.description
    await db.commit()
    await db.refresh(g)
    return {"code": 0, "data": {"id": g.id, "name": g.name, "skill_ids": json.loads(g.skill_ids)}}


@router.delete("/groups/{group_name}")
async def delete_group(
    group_name: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if group_name == "default":
        raise HTTPException(status_code=400, detail="Cannot delete default group")
    result = await db.execute(
        select(SkillGroup).where(SkillGroup.user_id == user.id, SkillGroup.name == group_name)
    )
    g = result.scalar_one_or_none()
    if g is None:
        raise HTTPException(status_code=404, detail="Group not found")
    await db.delete(g)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


# ── Back-upload skills from worker ────────────────────────────────────


@router.get("/worker/{worker_id}/list")
async def list_worker_skills(
    worker_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List skills installed in a worker's ~/.claude/skills/ directory."""
    from ..services.container_service import get_container_by_id
    import base64

    worker = await get_container_by_id(db, worker_id)
    if worker is None or worker.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    if worker.status != "running" or not worker.container_id:
        raise HTTPException(status_code=400, detail="Worker not running")

    import docker as _dk
    client = _dk.from_env()
    exec_id = client.api.exec_create(
        worker.container_id,
        ["/bin/sh", "-c", "ls -1 /work/.claude/skills/ 2>/dev/null || echo ''"],
        workdir="/work",
    )["Id"]
    output = client.api.exec_start(exec_id).decode("utf-8", errors="replace").strip()
    skill_names = [n for n in output.split("\n") if n]

    return {"code": 0, "data": {"skills": skill_names}}


@router.post("/worker/{worker_id}/upload")
async def upload_worker_skill(
    worker_id: str,
    skill_name: str,
    group_name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a skill from a worker back to the CAS store and add to a group."""
    from ..services.container_service import get_container_by_id

    worker = await get_container_by_id(db, worker_id)
    if worker is None or worker.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    if worker.status != "running" or not worker.container_id:
        raise HTTPException(status_code=400, detail="Worker not running")

    # Tar the skill directory in the worker and pipe it out
    import base64
    import docker as _dk
    import shlex
    from ..models.skill import SkillGroup

    client = _dk.from_env()
    script = (
        f"cd /work/.claude/skills && tar czf - {shlex.quote(skill_name)} 2>/dev/null | base64"
    )
    exec_id = client.api.exec_create(
        worker.container_id, ["/bin/sh", "-c", script], workdir="/work",
    )["Id"]
    output = client.api.exec_start(exec_id)

    if not output or len(output) < 100:
        raise HTTPException(status_code=404, detail=f"Skill '{skill_name}' not found in worker")

    import re
    # Strip possible Docker stream headers from output
    cleaned = re.sub(rb'\x01\x00\x00\x00\x00\x00\x00.', b'', output)
    cleaned = re.sub(rb'\x02\x00\x00\x00\x00\x00\x00.', b'', cleaned)

    try:
        content = base64.b64decode(cleaned.strip())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to decode skill archive")

    if not content or len(content) < 10:
        raise HTTPException(status_code=404, detail=f"Empty skill: {skill_name}")

    # Store in CAS
    sha, _, file_count = _store_cas(content, f"{skill_name}.tar.gz")

    # Check if skill already exists
    existing = await db.execute(select(Skill).where(Skill.sha256 == sha))
    skill = existing.scalar_one_or_none()
    if skill is None:
        skill = Skill(
            name=skill_name, sha256=sha, uploaded_by=user.id,
            description=f"Uploaded from worker: {worker.name}", file_count=file_count,
        )
        db.add(skill)
        await db.commit()
        await db.refresh(skill)

    # Add to group
    g_result = await db.execute(
        select(SkillGroup).where(SkillGroup.user_id == user.id, SkillGroup.name == group_name)
    )
    group = g_result.scalar_one_or_none()
    if group is None:
        group = SkillGroup(user_id=user.id, name=group_name, skill_ids="[]")
        db.add(group)
        await db.commit()
        await db.refresh(group)

    ids = json.loads(group.skill_ids)
    if skill.id not in ids:
        ids.append(skill.id)
        group.skill_ids = json.dumps(ids)
        await db.commit()

    return {"code": 0, "data": {"skill_id": skill.id, "name": skill_name, "sha256": sha, "group": group_name}}


# ── Deploy skills to worker ───────────────────────────────────────────


@router.post("/deploy/{worker_id}")
async def deploy_skills(
    worker_id: str,
    group_name: str = "default",
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Deploy a skill group's skills to a worker's ~/.claude/skills/ directory."""
    from ..services.container_service import get_container_by_id

    worker = await get_container_by_id(db, worker_id)
    if worker is None or worker.user_id != user.id:
        raise HTTPException(status_code=404, detail="Worker not found")
    if worker.status != "running" or not worker.container_id:
        raise HTTPException(status_code=400, detail="Worker not running")

    # Get group
    g_result = await db.execute(
        select(SkillGroup).where(SkillGroup.user_id == user.id, SkillGroup.name == group_name)
    )
    group = g_result.scalar_one_or_none()
    if group is None:
        raise HTTPException(status_code=404, detail="Skill group not found")

    skill_ids = json.loads(group.skill_ids)
    if not skill_ids:
        return {"code": 0, "data": {"deployed": 0, "message": "No skills in group"}}

    # Get skills
    s_result = await db.execute(select(Skill).where(Skill.id.in_(skill_ids)))
    skills = s_result.scalars().all()

    import base64
    import shlex

    import docker
    client = docker.from_env()

    deployed = 0
    errors: list[dict] = []
    for skill in skills:
        src = SKILLS_DIR / skill.sha256[:2] / skill.sha256
        if not src.exists():
            errors.append({"skill": skill.name, "error": "File not found in CAS"})
            continue
        encoded = base64.b64encode(src.read_bytes()).decode()
        # Decode and extract to /work/.claude/skills/{skill_name}
        qname = shlex.quote(skill.name)
        script = (
            f"mkdir -p /work/.claude/skills/{qname} /root/.claude/skills/{qname} && "
            f"echo {encoded} | base64 -d | tar xz -C /work/.claude/skills/{qname} && "
            f"cp -r /work/.claude/skills/{qname}/* /root/.claude/skills/{qname}/"
        )
        try:
            exec_id = client.api.exec_create(
                worker.container_id, ["/bin/sh", "-c", script], workdir="/work",
            )["Id"]
            client.api.exec_start(exec_id)
            deployed += 1
        except Exception as e:
            errors.append({"skill": skill.name, "error": str(e)[:120]})

    return {"code": 0, "data": {"deployed": deployed, "total": len(skills), "errors": errors}}
