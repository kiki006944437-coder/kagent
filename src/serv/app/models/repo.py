from sqlalchemy import ForeignKey, String, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin, UUIDMixin


class RepoAuth(Base, UUIDMixin, TimestampMixin):
    """User credential for pulling/pushing code repositories."""
    __tablename__ = "repo_auths"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    auth_type: Mapped[str] = mapped_column(String(16), default="ssh", nullable=False)  # ssh | http_token
    ssh_private_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    http_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    http_username: Mapped[str | None] = mapped_column(String(128), nullable=True)


class Repo(Base, UUIDMixin, TimestampMixin):
    """A code repository configuration linked to a user."""
    __tablename__ = "repos"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    branch: Mapped[str] = mapped_column(String(128), default="main", nullable=False)
    auth_id: Mapped[str | None] = mapped_column(
        String, ForeignKey("repo_auths.id"), nullable=True, index=True
    )
    status: Mapped[str] = mapped_column(String(16), default="unverified", nullable=False)
    # unverified | ok | readonly | error
    status_msg: Mapped[str | None] = mapped_column(String(256), nullable=True)
    clone_depth: Mapped[int] = mapped_column(default=1, nullable=False)
