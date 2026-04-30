"""Worker template — saved worker configurations for reuse."""

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class WorkerTemplate(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "worker_templates"

    user_id: Mapped[str] = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str | None] = mapped_column(String(256), nullable=True)
    config_json: Mapped[str] = mapped_column(Text, nullable=False)
