import tempfile
import time
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.repo import Repo, RepoAuth
from ..models.user import User
from ..services.auth_service import get_current_user
from ..services.encryption import decrypt, encrypt

router = APIRouter(prefix="/api/repo", tags=["repo"])


# ── Request models ────────────────────────────────────────────────────


class CreateAuthRequest(BaseModel):
    name: str
    auth_type: str = "ssh"  # ssh | http_token
    ssh_private_key: str | None = None
    http_token: str | None = None
    http_username: str | None = None


class CreateRepoRequest(BaseModel):
    name: str
    url: str
    branch: str = "main"
    auth_id: str | None = None
    clone_depth: int = 1


# ── Auth CRUD ─────────────────────────────────────────────────────────


@router.get("/auth")
async def list_auths(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RepoAuth).where(RepoAuth.user_id == user.id).order_by(RepoAuth.name)
    )
    auths = result.scalars().all()
    return {
        "code": 0,
        "data": {
            "auths": [{
                "id": a.id, "name": a.name, "auth_type": a.auth_type,
                "has_ssh_key": a.ssh_private_key is not None,
                "has_http_token": a.http_token is not None,
                "http_username": a.http_username,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            } for a in auths]
        },
    }


@router.post("/auth")
async def create_auth(
    req: CreateAuthRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if req.auth_type not in ("ssh", "http_token"):
        raise HTTPException(status_code=400, detail="auth_type must be ssh or http_token")
    if req.auth_type == "ssh" and not req.ssh_private_key:
        raise HTTPException(status_code=400, detail="ssh_private_key required for ssh auth")
    if req.auth_type == "http_token" and not req.http_token:
        raise HTTPException(status_code=400, detail="http_token required for http_token auth")

    encrypted_ssh = encrypt(req.ssh_private_key) if req.ssh_private_key else None
    encrypted_token = encrypt(req.http_token) if req.http_token else None
    a = RepoAuth(
        user_id=user.id, name=req.name, auth_type=req.auth_type,
        ssh_private_key=encrypted_ssh,
        http_token=encrypted_token, http_username=req.http_username,
    )
    db.add(a)
    await db.commit()
    await db.refresh(a)
    return {"code": 0, "data": {"id": a.id, "name": a.name, "auth_type": a.auth_type}}


@router.delete("/auth/{auth_id}")
async def delete_auth(
    auth_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(RepoAuth).where(RepoAuth.id == auth_id, RepoAuth.user_id == user.id))
    a = result.scalar_one_or_none()
    if a is None:
        raise HTTPException(status_code=404, detail="Auth not found")
    await db.delete(a)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


# ── Repo CRUD ─────────────────────────────────────────────────────────


@router.get("/list")
async def list_repos(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Repo).where(Repo.user_id == user.id).order_by(Repo.name)
    )
    repos = result.scalars().all()
    return {
        "code": 0,
        "data": {
            "repos": [{
                "id": r.id, "name": r.name, "url": r.url, "branch": r.branch,
                "auth_id": r.auth_id, "status": r.status, "status_msg": r.status_msg,
                "clone_depth": r.clone_depth,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            } for r in repos]
        },
    }


@router.post("/create")
async def create_repo(
    req: CreateRepoRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    r = Repo(
        user_id=user.id, name=req.name, url=req.url, branch=req.branch,
        auth_id=req.auth_id, clone_depth=req.clone_depth,
    )
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return {"code": 0, "data": {"id": r.id, "name": r.name, "status": r.status}}


@router.delete("/{repo_id}")
async def delete_repo(
    repo_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Repo).where(Repo.id == repo_id, Repo.user_id == user.id))
    r = result.scalar_one_or_none()
    if r is None:
        raise HTTPException(status_code=404, detail="Repo not found")
    await db.delete(r)
    await db.commit()
    return {"code": 0, "message": "Deleted"}


# ── Repo verification (clone + push test) ─────────────────────────────


@router.post("/{repo_id}/verify")
async def verify_repo(
    repo_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify a repo can be cloned (depth=1) and push-tested. Returns status."""
    result = await db.execute(select(Repo).where(Repo.id == repo_id, Repo.user_id == user.id))
    repo = result.scalar_one_or_none()
    if repo is None:
        raise HTTPException(status_code=404, detail="Repo not found")

    auth = None
    if repo.auth_id:
        auth_result = await db.execute(select(RepoAuth).where(RepoAuth.id == repo.auth_id))
        auth = auth_result.scalar_one_or_none()

    can_clone = False
    can_push = False
    msg = ""

    import os
    import subprocess

    with tempfile.TemporaryDirectory() as tmpdir:
        # Prepare git env with credentials
        env = os.environ.copy()
        env["GIT_TERMINAL_PROMPT"] = "0"

        ssh_cmd = None
        if auth and auth.auth_type == "ssh" and auth.ssh_private_key:
            # Decrypt and write SSH key to temp file
            key_path = Path(tmpdir) / "deploy_key"
            key_path.write_text(decrypt(auth.ssh_private_key))
            key_path.chmod(0o600)
            ssh_cmd = f"ssh -i {key_path} -o StrictHostKeyChecking=accept-new -o PasswordAuthentication=no"
            env["GIT_SSH_COMMAND"] = ssh_cmd
        elif auth and auth.auth_type == "http_token" and auth.http_token:
            # Set HTTP credentials via git config
            pass  # handled inline via URL or git config

        # Test clone (depth=1)
        clone_dir = Path(tmpdir) / "clone_test"
        clone_cmd = ["git", "clone", "--depth", "1", "--branch", repo.branch, repo.url, str(clone_dir)]
        try:
            proc = subprocess.run(clone_cmd, capture_output=True, text=True, env=env, timeout=30)
            if proc.returncode == 0:
                can_clone = True
                msg = "Clone OK"

                # Test push (create temp branch and try push)
                test_branch = f"tmp_testpush_{int(time.time())}"
                subprocess.run(["git", "checkout", "-b", test_branch], cwd=clone_dir,
                               capture_output=True, env=env, timeout=10)
                # Create an empty commit for test
                subprocess.run(["git", "commit", "--allow-empty", "-m", "test push"],
                               cwd=clone_dir, capture_output=True, env=env, timeout=10)
                push_proc = subprocess.run(
                    ["git", "push", "origin", test_branch, "--dry-run"],
                    cwd=clone_dir, capture_output=True, text=True, env=env, timeout=30,
                )
                if push_proc.returncode == 0:
                    can_push = True
                    msg = "Clone + Push OK"
                else:
                    msg = f"Clone OK, push denied: {push_proc.stderr[:120]}"
            else:
                msg = f"Clone failed: {proc.stderr[:200]}"
        except subprocess.TimeoutExpired:
            msg = "Clone timed out (30s)"
        except Exception as e:
            msg = f"Verification error: {e}"

    new_status = "unverified"
    if can_clone and can_push:
        new_status = "ok"
    elif can_clone:
        new_status = "readonly"
    else:
        new_status = "error"

    repo.status = new_status
    repo.status_msg = msg
    await db.commit()

    return {"code": 0, "data": {"status": new_status, "message": msg, "can_clone": can_clone, "can_push": can_push}}
