"""WebSocket endpoint for real-time notification push."""

import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..services.auth_service import decode_token
from ..services.event_bus import bus

router = APIRouter()


@router.websocket("/ws/notifications")
async def notifications_ws(ws: WebSocket):
    token = ws.query_params.get("token", "")
    if not token:
        await ws.close(code=4001)
        return

    payload = decode_token(token)
    if payload is None:
        await ws.close(code=4001)
        return

    user_id: str = payload.get("sub", "")
    if not user_id:
        await ws.close(code=4001)
        return

    await ws.accept()
    queue = bus.subscribe(user_id)

    async def _recv_loop():
        """Drain client messages to detect disconnect."""
        while True:
            try:
                await ws.receive_text()
            except Exception:
                break

    recv_task = asyncio.create_task(_recv_loop())

    try:
        while not recv_task.done():
            try:
                msg = await asyncio.wait_for(queue.get(), timeout=30)
                await ws.send_text(msg)
            except asyncio.TimeoutError:
                await ws.send_text('{"type":"ping"}')
    except WebSocketDisconnect:
        pass
    finally:
        recv_task.cancel()
        bus.unsubscribe(user_id, queue)
