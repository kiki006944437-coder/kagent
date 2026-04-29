from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class AgentConfig(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agent_configs"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(64), default="default", nullable=False)
    driver: Mapped[str] = mapped_column(String(32), default="claude", nullable=False)
    base_url: Mapped[str] = mapped_column(
        String(256), default="https://api.deepseek.com/anthropic", nullable=False
    )
    auth_token_encrypted: Mapped[str | None] = mapped_column(String(512), nullable=True)
    model: Mapped[str] = mapped_column(String(128), default="deepseek-v4-pro[1m]", nullable=False)
    opus_model: Mapped[str] = mapped_column(
        String(128), default="deepseek-v4-pro[1m]", nullable=False
    )
    sonnet_model: Mapped[str] = mapped_column(
        String(128), default="deepseek-v4-pro[1m]", nullable=False
    )
    haiku_model: Mapped[str] = mapped_column(
        String(128), default="deepseek-v4-flash", nullable=False
    )
    subagent_model: Mapped[str] = mapped_column(
        String(128), default="deepseek-v4-flash", nullable=False
    )
    effort_level: Mapped[str] = mapped_column(String(16), default="max", nullable=False)
    compress_threshold: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
