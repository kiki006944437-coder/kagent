from .base import AgentDriver
from .claude import ClaudeDriver
from .kimi import KimiDriver
from .qwen import QwenDriver

_drivers: dict[str, AgentDriver] = {}


def _init():
    for cls in [ClaudeDriver, QwenDriver, KimiDriver]:
        inst = cls()
        _drivers[inst.name] = inst


def get_driver(name: str) -> AgentDriver | None:
    return _drivers.get(name)


def list_drivers() -> list[AgentDriver]:
    return list(_drivers.values())


_init()
