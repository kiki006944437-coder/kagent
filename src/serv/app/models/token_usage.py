from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from .base import UUIDMixin, Base


class TokenUsage(Base, UUIDMixin):
    __tablename__ = "token_usage"

    user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users.id"), nullable=False, index=True
    )
    driver: Mapped[str] = mapped_column(String(32), default="claude", nullable=False)
    input_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    cache_read_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    cache_write_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    model: Mapped[str] = mapped_column(String(128), nullable=False, default="unknown")
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime, default=func.now(), nullable=False
    )

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens
