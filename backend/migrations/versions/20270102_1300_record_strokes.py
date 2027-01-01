"""Record Strokes and putting"""

import sqlalchemy as sa

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "scorecard_holes",
        # Every hole saved before this was a Count-only Hole, which is always complete.
        sa.Column("is_complete", sa.Boolean(), server_default=sa.true(), nullable=False),
    )
    op.add_column(
        "scorecard_holes", sa.Column("first_putt_distance", sa.String(length=6), nullable=True)
    )
    op.add_column("scorecard_holes", sa.Column("putts", sa.Integer(), nullable=True))
    op.create_table(
        "strokes",
        sa.Column("scorecard_id", sa.Uuid(), primary_key=True),
        sa.Column("hole_number", sa.Integer(), primary_key=True),
        sa.Column("position", sa.Integer(), primary_key=True),
        sa.Column("club", sa.String(length=6), nullable=False),
        sa.Column("starting_position", sa.String(length=7), nullable=False),
        sa.Column("result", sa.String(length=7), nullable=False),
        sa.Column("penalty_strokes", sa.Integer(), nullable=False),
        sa.Column("forward_drop", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(
            ["scorecard_id", "hole_number"],
            ["scorecard_holes.scorecard_id", "scorecard_holes.number"],
        ),
    )


def downgrade() -> None:
    op.drop_table("strokes")
    op.drop_column("scorecard_holes", "putts")
    op.drop_column("scorecard_holes", "first_putt_distance")
    op.drop_column("scorecard_holes", "is_complete")
