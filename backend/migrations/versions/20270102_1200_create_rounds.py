"""Create Rounds and Scorecards"""

import sqlalchemy as sa

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "rounds",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "course_version_id", sa.Uuid(), sa.ForeignKey("course_versions.id"), nullable=False
        ),
        sa.Column("played_on", sa.Date(), nullable=False),
        sa.Column("holes_played", sa.String(length=7), nullable=False),
        sa.Column("created_by", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_table(
        "scorecards",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("round_id", sa.Uuid(), sa.ForeignKey("rounds.id"), nullable=False),
        sa.Column("player_id", sa.Uuid(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("tee_id", sa.Uuid(), sa.ForeignKey("tees.id"), nullable=False),
        sa.UniqueConstraint("round_id", "player_id"),
    )
    op.create_table(
        "scorecard_holes",
        sa.Column("scorecard_id", sa.Uuid(), sa.ForeignKey("scorecards.id"), primary_key=True),
        sa.Column("number", sa.Integer(), primary_key=True),
        sa.Column("stroke_count", sa.Integer(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("scorecard_holes")
    op.drop_table("scorecards")
    op.drop_table("rounds")
