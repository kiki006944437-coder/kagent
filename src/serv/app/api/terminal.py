import asyncio
import logging

import docker
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from ..database import _get_sessionmaker
from ..models.user import User
from ..services.auth_service import decode_token
from ..services.container_service import get_container_status

logger = logging.getLogger("terminal")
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
    logger.info(f"Terminal WS accepted for user {user.id}")

    client = docker.from_env()
    cmd = "tmux new-session -A -s main 2>/dev/null || /bin/bash -i"
    exec_id = client.api.exec_create(
        container.container_id,
        cmd,
        stdin=True,
        tty=True,
        environment={"TERM": "xterm-256color", "HOME": "/work"},
    )["Id"]

    sock = client.api.exec_start(exec_id, socket=True)
    raw = sock._sock
    loop = asyncio.get_event_loop()

    async def bridge():
        """Bridge docker socket <-> WebSocket with non-blocking I/O."""
        stop = False

        async def docker_to_ws():
            nonlocal stop
            while not stop:
                try:
                    data = await loop.sock_recv(raw, 4096)
                    if data:
                        # Strip Docker stream headers: 8 bytes (type+reserved+size)
                        clean = bytearray()
                        i = 0
                        while i < len(data):
                            if data[i] in (1, 2) and i + 8 <= len(data):
                                i += 8  # skip stream header
                            else:
                                clean.append(data[i])
                                i += 1
                        if clean:
                            await ws.send_bytes(bytes(clean))
                    else:
                        logger.info("Docker socket closed")
                        stop = True
                        break
                except BlockingIOError:
                    await asyncio.sleep(0.05)
                except Exception as e:
                    logger.warning(f"docker->ws error: {e}")
                    stop = True
                    break

        async def ws_to_docker():
            nonlocal stop
            try:
                while not stop:
                    try:
                        data = await asyncio.wait_for(ws.receive_bytes(), timeout=0.1)
                        await loop.sock_sendall(raw, data)
                    except TimeoutError:
                        continue
                    except WebSocketDisconnect:
                        logger.info("WebSocket disconnected")
                        break
            except Exception as e:
                logger.warning(f"ws->docker error: {e}")
            finally:
                stop = True

        await asyncio.gather(docker_to_ws(), ws_to_docker())

    try:
        await asyncio.wait_for(bridge(), timeout=3600)
    except TimeoutError:
        pass
    except Exception as e:
        logger.error(f"Terminal bridge error: {e}")
    finally:
        try:
            sock.close()
        except Exception:
            pass
