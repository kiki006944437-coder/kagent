import asyncio

import docker
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from ..database import _get_sessionmaker
from ..models.user import User
from ..services.auth_service import decode_token
from ..services.container_service import get_container_status

router = APIRouter()


@router.websocket("/ws/terminal")
async def terminal_ws(ws: WebSocket):
    token = ws.query_params.get("token")
    if not token:
        await ws.close(code=4001, reason="Missing token")
        return

    sessionmaker = _get_sessionmaker()
    async with sessionmaker() as db:
        try:
            payload = decode_token(token)
            result = await db.execute(select(User).where(User.id == payload.get("sub")))
            user = result.scalar_one_or_none()
            if user is None:
                raise ValueError("User not found")
        except Exception:
            await ws.close(code=4001, reason="Invalid token")
            return

        container = await get_container_status(db, user.id)
        if container is None or container.status != "running":
            await ws.accept()
            await ws.send_text("\r\nContainer not running. Start it from the Dashboard.\r\n")
            await ws.close()
            return

    await ws.accept()

    client = docker.from_env()
    env = {
        "TERM": "xterm-256color",
        "HOME": "/work",
    }
    # Use tmux for session persistence when available, fallback to bash -i
    cmd = "tmux new-session -A -s main 2>/dev/null || /bin/bash -i"
    exec_result = client.api.exec_create(
        container.container_id,
        cmd,
        stdin=True,
        tty=True,
        environment=env,
    )

    sock = client.api.exec_start(exec_result["Id"], detach=False, tty=True)
    # Set a nice PS1 prompt: green user@stock-agent, blue path
    ps1 = b"export PS1='\\[\\e[32m\\]\\u@stock-agent\\[\\e[0m\\]"
    ps1 += b":\\[\\e[34m\\]\\w\\[\\e[0m\\]\\$ '\n"
    sock.write(ps1)
    loop = asyncio.get_event_loop()

    async def read_from_container():
        while True:
            try:
                data = await loop.run_in_executor(None, sock.read, 4096)
                if data:
                    await ws.send_bytes(data)
                else:
                    break
            except Exception:
                break

    async def write_to_container():
        try:
            while True:
                data = await ws.receive_bytes()
                sock.write(data)
        except WebSocketDisconnect:
            pass
        except Exception:
            pass

    try:
        read_task = asyncio.create_task(read_from_container())
        write_task = asyncio.create_task(write_to_container())
        done, _ = await asyncio.wait(
            [read_task, write_task],
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in [read_task, write_task]:
            if not task.done():
                task.cancel()
    finally:
        try:
            sock.close()
        except Exception:
            pass
