from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class PublishedItem(Base, UUIDMixin, TimestampMixin):
    """User-published item shareable with other users (skills, configs, env)."""
    __tablename__ = "published_items"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    username: Mapped[str] = mapped_column(String(64), nullable=False)
    item_type: Mapped[str] = mapped_column(String(16), nullable=False)  # skill | agent_config | env
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    title: Mapped[str] = mapped_column(String(256), nullable=False)
    description: Mapped[str | None] = mapped_column(String(512), nullable=True)
    data_json: Mapped[str] = mapped_column(Text, nullable=False)
    # data_json stores the sanitized item data (no secrets)
