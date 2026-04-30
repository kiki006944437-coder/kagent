"""add_worker_schedule

Revision ID: e8d54844f17d
Revises: 7d9e7d708420
Create Date: 2026-04-30 04:46:20.359875
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e8d54844f17d'
down_revision: Union[str, None] = '7d9e7d708420'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('containers') as batch_op:
        batch_op.add_column(sa.Column('schedule_enabled', sa.Boolean(), nullable=False, server_default=sa.text('0')))
        batch_op.add_column(sa.Column('schedule_start', sa.String(length=5), nullable=True))
        batch_op.add_column(sa.Column('schedule_stop', sa.String(length=5), nullable=True))
        batch_op.add_column(sa.Column('schedule_days', sa.String(length=32), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('containers') as batch_op:
        batch_op.drop_column('schedule_days')
        batch_op.drop_column('schedule_stop')
        batch_op.drop_column('schedule_start')
        batch_op.drop_column('schedule_enabled')
