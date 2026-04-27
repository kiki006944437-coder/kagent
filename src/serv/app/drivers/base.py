from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class EnvTemplate:
    """Describes an environment variable for the driver UI."""

    key: str
    label: str
    default: str = ""
    secret: bool = False


class AgentDriver(ABC):
    """Abstract agent driver interface."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique driver name (e.g. 'claude', 'qwen', 'kimi')."""
        ...

    @property
    @abstractmethod
    def label(self) -> str:
        """Human-readable label (e.g. 'Claude (Anthropic)')."""
        ...

    @property
    @abstractmethod
    def available(self) -> bool:
        """Whether this driver is implemented and ready."""
        ...

    @abstractmethod
    def env_template(self) -> list[EnvTemplate]:
        """List of env vars the driver needs."""
        ...

    def default_env(self) -> dict[str, str]:
        """Default values for env vars."""
        return {e.key: e.default for e in self.env_template()}
