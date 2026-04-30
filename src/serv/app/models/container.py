from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class Container(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "containers"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(64), default="default", nullable=False)
    container_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(String(16), default="stopped", nullable=False, index=True)
    port: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_tag: Mapped[str | None] = mapped_column(String(128), nullable=True)
    description: Mapped[str | None] = mapped_column(String(256), nullable=True)
    last_active_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    schedule_enabled: Mapped[bool] = mapped_column(default=False, nullable=False)
    schedule_start: Mapped[str | None] = mapped_column(String(5), nullable=True)  # HH:MM
    schedule_stop: Mapped[str | None] = mapped_column(String(5), nullable=True)   # HH:MM
    schedule_days: Mapped[str | None] = mapped_column(String(32), nullable=True)  # comma-sep: 0=Mon..6=Sun
