"""add_conversation_share_token

Revision ID: 328eb9625b5f
Revises: 253df0c8d844
Create Date: 2026-04-30 03:31:31.653484
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '328eb9625b5f'
down_revision: Union[str, None] = '253df0c8d844'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('conversations') as batch_op:
        batch_op.add_column(sa.Column('share_token', sa.String(length=64), nullable=True))
        batch_op.create_unique_constraint('uq_conv_share_token', ['share_token'])


def downgrade() -> None:
    with op.batch_alter_table('conversations') as batch_op:
        batch_op.drop_constraint('uq_conv_share_token', type_='unique')
        batch_op.drop_column('share_token')
