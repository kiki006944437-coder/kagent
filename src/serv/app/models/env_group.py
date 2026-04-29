from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class EnvGroup(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "env_groups"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(64), default="default", nullable=False)
    vars_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    description: Mapped[str | None] = mapped_column(String(256), nullable=True)
