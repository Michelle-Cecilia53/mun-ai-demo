"""Shared amendment ballots for human meetings."""
from alembic import op
import sqlalchemy as sa

revision = "003_amendment_ballots"
down_revision = "002_delegate"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "amendment_ballots",
        sa.Column("conference_id", sa.String(36), sa.ForeignKey("conferences.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("motion", sa.JSON(), nullable=False),
        sa.Column("accepted", sa.JSON(), nullable=True),
    )


def downgrade():
    op.drop_table("amendment_ballots")
