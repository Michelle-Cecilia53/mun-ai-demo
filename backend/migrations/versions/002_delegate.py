"""Private delegate configuration and reviewed interaction history."""
from alembic import op
import sqlalchemy as sa

revision = "002_delegate"
down_revision = "001_accounts"
branch_labels = None
depends_on = None

def scope(primary=False):
    return [
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=primary, nullable=False),
        sa.Column("conference_id", sa.String(36), sa.ForeignKey("conferences.id", ondelete="CASCADE"), primary_key=primary, nullable=False),
    ]

def upgrade():
    op.create_table("delegate_profiles", *scope(True), sa.Column("behavior", sa.JSON(), nullable=False))
    op.create_table("delegate_turns", sa.Column("id", sa.String(36), primary_key=True), *scope(),
                    sa.Column("created_at", sa.Integer(), nullable=False),
                    sa.Column("context", sa.JSON(), nullable=False),
                    sa.Column("result", sa.JSON(), nullable=False), sa.Column("review", sa.JSON(), nullable=True))
    op.create_index("ix_delegate_turns_scope", "delegate_turns", ["user_id", "conference_id", "created_at"])

def downgrade():
    op.drop_table("delegate_turns")
    op.drop_table("delegate_profiles")
