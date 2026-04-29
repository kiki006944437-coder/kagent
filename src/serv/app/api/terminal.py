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
    env = {"TERM": "xterm-256color", "HOME": "/work", "SHELL": "/bin/bash"}
    cmd = "tmux new-session -A -s main 2>/dev/null || /bin/bash -i"

    exec_id = client.api.exec_create(
        container.container_id, cmd, stdin=True, tty=True, environment=env
    )["Id"]

    # Use socket=True for real bidirectional TTY — does NOT block
    sock = client.api.exec_start(exec_id, socket=True)
    # Get the underlying raw socket
    raw_sock = sock._sock
    raw_sock.setblocking(False)

    # Resize terminal to match xterm.js
    try:
        client.api.exec_resize(exec_id, height=40, width=120)
    except Exception:
        pass

    loop = asyncio.get_event_loop()
    stop_event = asyncio.Event()

    async def read_from_container():
        while not stop_event.is_set():
            try:
                data = await loop.sock_recv(raw_sock, 4096)
                if data:
                    await ws.send_bytes(data)
                else:
                    break
            except OSError:
                await asyncio.sleep(0.01)
            except Exception:
                break

    async def write_to_container():
        try:
            while not stop_event.is_set():
                try:
                    data = await asyncio.wait_for(ws.receive_bytes(), timeout=0.1)
                    await loop.sock_sendall(raw_sock, data)
                except TimeoutError:
                    continue
                except WebSocketDisconnect:
                    break
        except Exception:
            pass
        finally:
            stop_event.set()

    try:
        read_task = asyncio.create_task(read_from_container())
        write_task = asyncio.create_task(write_to_container())
        done, _ = await asyncio.wait(
            [read_task, write_task], return_when=asyncio.FIRST_COMPLETED,
        )
        stop_event.set()
        for task in [read_task, write_task]:
            if not task.done():
                task.cancel()
    finally:
        try:
            sock.close()
        except Exception:
            pass
