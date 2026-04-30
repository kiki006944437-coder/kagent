import asyncio
import json
import logging
import struct

import docker
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from ..database import _get_sessionmaker
from ..models.user import User
from ..services.auth_service import decode_token
from ..services.container_service import get_container_by_id, list_user_containers

logger = logging.getLogger("terminal")
router = APIRouter()


class DockerMultiplexParser:
    """Parses Docker's multiplex protocol: 8-byte header + payload frames.

    Header: [stream:1][:3][size:4 big-endian] — payload follows.
    This is used even with TTY sessions in exec mode.
    """

    def __init__(self):
        self._buf = bytearray()
        self._header_size = 8

    def feed(self, data: bytes) -> bytes:
        """Feed raw data, return stripped payload bytes."""
        self._buf.extend(data)
        out = bytearray()

        while len(self._buf) >= self._header_size:
            stream_type = self._buf[0]
            if stream_type not in (0, 1, 2):
                # Not a valid header — skip the byte and continue
                out.append(self._buf.pop(0))
                continue

            size = struct.unpack(">I", self._buf[4:8])[0]
            total = self._header_size + size

            if len(self._buf) < total:
                break  # Need more data

            # Skip header, emit payload
            payload = self._buf[self._header_size:total]
            out.extend(payload)
            del self._buf[:total]

        return bytes(out)

BASHRC_CONTENT = r"""# K_AGENT_PS1
export SHELL=/bin/bash
export TERM=xterm-256color

# Source system bashrc
[ -f /etc/bash.bashrc ] && . /etc/bash.bashrc

# Colored prompt
force_color_prompt=yes
if [ -n "$force_color_prompt" ] && [ -x /usr/bin/tput ] && tput setaf 1 >/dev/null 2>&1; then
    color_prompt=yes
fi
if [ "$color_prompt" = yes ]; then
    PS1='\[\033[01;32m\]\u@\h\[\033[00m\]:\[\033[01;34m\]\w\[\033[00m\]\$ '
else
    PS1='\u@\h:\w\$ '
fi
unset color_prompt force_color_prompt

# Terminal title
case "$TERM" in
xterm*|rxvt*)
    PS1="\[\e]0;\u@\h: \w\a\]$PS1"
    ;;
esac

# Aliases
alias ls='ls --color=auto' 2>/dev/null
alias ll='ls -l' 2>/dev/null
alias la='ls -A' 2>/dev/null
alias grep='grep --color=auto' 2>/dev/null

# History
HISTSIZE=5000
HISTFILESIZE=10000
HISTCONTROL=ignoreboth
shopt -s histappend 2>/dev/null
"""


def _ensure_bashrc(client, container_id: str) -> None:
    """Create /work/.bashrc and /work/.bash_profile so PS1 always renders.

    bash -l (login) reads ~/.bash_profile; bash -i (non-login) reads ~/.bashrc.
    We create both so the prompt works regardless of invocation.
    """
    script = (
        'if [ ! -f /work/.bashrc ] || ! grep -q K_AGENT_PS1 /work/.bashrc 2>/dev/null; then '
        'printf "%s" "$1" > /work/.bashrc; fi; '
        'if [ ! -f /work/.bash_profile ] || ! grep -q K_AGENT_PS1 /work/.bash_profile 2>/dev/null; then '
        'printf "%s\n" "# K_AGENT_PS1" "[ -f ~/.bashrc ] && . ~/.bashrc" > /work/.bash_profile; fi'
    )
    try:
        exec_id = client.api.exec_create(container_id, [
            "/bin/sh", "-c", script, "sh", BASHRC_CONTENT,
        ], workdir="/work")["Id"]
        client.api.exec_start(exec_id)
    except Exception:
        logger.warning("Failed to ensure bashrc in /work", exc_info=True)


@router.websocket("/ws/terminal")
async def terminal_ws(ws: WebSocket):
    token = ws.query_params.get("token")
    if not token:
        await ws.close(code=4001, reason="Missing token")
        return

    # Optional: per-tab session name for URL-addressable terminals
    session_name = ws.query_params.get("session") or "main"
    session_name = "".join(c for c in session_name if c.isalnum() or c in "-_")[:64] or "main"

    # Worker ID: which worker container to connect to
    worker_id = ws.query_params.get("worker_id")
    # Optional: env group name for injecting environment variables
    env_group = ws.query_params.get("env_group") or "default"

    sessionmaker = _get_sessionmaker()
    import json as _json

    from ..models.env_group import EnvGroup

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

        # Resolve worker: use provided id or pick first running
        container = None
        if worker_id:
            container = await get_container_by_id(db, worker_id)
            if container is None or container.user_id != user.id:
                await ws.close(code=4004, reason="Worker not found")
                return
        else:
            workers = await list_user_containers(db, user.id)
            for w in workers:
                if w.status == "running":
                    container = w
                    break

        if container is None or container.status != "running":
            await ws.accept()
            await ws.send_text("\r\nNo running worker. Create one from the Dashboard.\r\n")
            await ws.close()
            return

        # Inject env group vars into the terminal process
        term_env: dict[str, str] = {
            "TERM": "xterm-256color",
            "HOME": "/work",
            "SHELL": "/bin/bash",
        }
        env_result = await db.execute(
            select(EnvGroup).where(EnvGroup.user_id == user.id, EnvGroup.name == env_group)
        )
        env_row = env_result.scalar_one_or_none()
        if env_row and env_row.vars_json:
            try:
                vars_dict = _json.loads(env_row.vars_json)
                term_env.update(vars_dict)
            except Exception:
                pass

    await ws.accept()
    logger.info(f"Terminal WS connected for user={user.id} container={container.container_id[:12]} session={session_name}")

    client = docker.from_env()

    # Ensure .bashrc with PS1 exists in /work
    _ensure_bashrc(client, container.container_id)

    try:
        exec_id = client.api.exec_create(
            container.container_id,
            ["/usr/bin/tmux", "new-session", "-A", "-s", session_name],
            stdin=True,
            tty=True,
            workdir="/work",
            environment=term_env,
        )["Id"]
        logger.info(f"Using tmux session '{session_name}' for user={user.id}")
    except Exception:
        exec_id = client.api.exec_create(
            container.container_id,
            ["/bin/bash", "-i"],
            stdin=True,
            tty=True,
            workdir="/work",
            environment=term_env,
        )["Id"]
        logger.info(f"Using plain bash for user={user.id} (tmux not available)")

    sock = client.api.exec_start(exec_id, socket=True)
    # Docker multiplexes even TTY exec output: [stream:1][:3][size:4] + payload.
    # Use a proper parser to strip the 8-byte headers.
    raw_sock = sock._sock if hasattr(sock, "_sock") else sock
    raw_sock.setblocking(False)
    demux = DockerMultiplexParser()

    loop = asyncio.get_event_loop()
    stop = False

    async def docker_to_ws():
        nonlocal stop
        try:
            while not stop:
                try:
                    data = await loop.sock_recv(raw_sock, 65536)
                    if data:
                        clean = demux.feed(data)
                        if clean:
                            await ws.send_bytes(clean)
                    else:
                        logger.info("Docker PTY socket closed (EOF)")
                        stop = True
                        try:
                            await ws.close(code=1000, reason="Container session ended")
                        except Exception:
                            pass
                        break
                except BlockingIOError:
                    await asyncio.sleep(0.02)
                except TimeoutError:
                    continue
                except Exception as e:
                    logger.warning(f"docker->ws: {e}")
                    stop = True
                    break
        finally:
            stop = True
            try:
                await ws.close(code=1000, reason="Session ended")
            except Exception:
                pass

    async def ws_to_docker():
        nonlocal stop
        try:
            while not stop:
                try:
                    msg = await asyncio.wait_for(ws.receive_text(), timeout=0.1)
                except TimeoutError:
                    continue
                except WebSocketDisconnect:
                    logger.info("WS disconnected by client")
                    break

                # Try resize/ping message, otherwise treat as terminal input
                try:
                    obj = json.loads(msg)
                    if obj.get("type") in ("resize", "ping"):
                        if obj.get("type") == "resize":
                            rows = obj.get("rows")
                            cols = obj.get("cols")
                            if rows and cols:
                                try:
                                    client.api.exec_resize(exec_id, height=rows, width=cols)
                                except Exception:
                                    pass
                        continue
                except (json.JSONDecodeError, TypeError):
                    pass

                await loop.sock_sendall(raw_sock, msg.encode())
        except Exception as e:
            logger.warning(f"ws->docker: {e}")
        finally:
            stop = True

    task_d2w = asyncio.create_task(docker_to_ws())
    task_w2d = asyncio.create_task(ws_to_docker())
    try:
        await asyncio.wait_for(
            asyncio.gather(task_d2w, task_w2d),
            timeout=86400,
        )
    except TimeoutError:
        pass
    except Exception as e:
        logger.error(f"Terminal bridge error: {e}")
    finally:
        for t in (task_d2w, task_w2d):
            if not t.done():
                t.cancel()
        logger.info(f"Terminal session ended for user={user.id}")
        try:
            sock.close()
        except Exception:
            pass
