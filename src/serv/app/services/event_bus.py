"""Simple in-memory event bus for publishing notifications to WebSocket clients."""

import asyncio
import json
from collections import defaultdict


class EventBus:
    """Publish-subscribe event bus for in-process notifications."""

    def __init__(self):
        self._subscribers: dict[str, set[asyncio.Queue]] = defaultdict(set)

    def subscribe(self, user_id: str) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue()
        self._subscribers[user_id].add(queue)
        return queue

    def unsubscribe(self, user_id: str, queue: asyncio.Queue):
        self._subscribers[user_id].discard(queue)
        if not self._subscribers[user_id]:
            del self._subscribers[user_id]

    async def publish(self, user_id: str, event_type: str, detail: str = "", data: dict | None = None):
        if user_id not in self._subscribers:
            return
        msg = json.dumps({"type": event_type, "detail": detail, "data": data or {}})
        dead = set()
        for q in self._subscribers[user_id]:
            try:
                q.put_nowait(msg)
            except asyncio.QueueFull:
                dead.add(q)
        for q in dead:
            self._subscribers[user_id].discard(q)

    async def broadcast(self, event_type: str, detail: str = "", data: dict | None = None):
        """Publish to ALL connected users."""
        msg = json.dumps({"type": event_type, "detail": detail, "data": data or {}})
        all_dead: dict[str, set] = {}
        for user_id, queues in list(self._subscribers.items()):
            dead = set()
            for q in queues:
                try:
                    q.put_nowait(msg)
                except asyncio.QueueFull:
                    dead.add(q)
            if dead:
                all_dead[user_id] = dead
        for uid, dead_set in all_dead.items():
            for q in dead_set:
                self._subscribers[uid].discard(q)


bus = EventBus()
