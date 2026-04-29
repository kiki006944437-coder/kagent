from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class SkillGroup(Base, UUIDMixin, TimestampMixin):
    """A named group of skills belonging to a user."""
    __tablename__ = "skill_groups"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(64), default="default", nullable=False)
    description: Mapped[str | None] = mapped_column(String(256), nullable=True)
    skill_ids: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    # JSON array of skill IDs referencing the CAS store


class Skill(Base, UUIDMixin, TimestampMixin):
    """A skill stored in CAS (content-addressable storage)."""
    __tablename__ = "skills"

    name: Mapped[str] = mapped_column(String(128), nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(String(512), nullable=True)
    uploaded_by: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    file_count: Mapped[int] = mapped_column(default=0, nullable=False)
