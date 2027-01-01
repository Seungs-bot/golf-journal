"""Create Courses"""

import sqlalchemy as sa

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_table(
        "course_versions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("course_id", sa.Uuid(), sa.ForeignKey("courses.id"), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("hole_count", sa.Integer(), nullable=False),
        sa.UniqueConstraint("course_id", "number"),
    )
    op.create_table(
        "course_holes",
        sa.Column(
            "course_version_id", sa.Uuid(), sa.ForeignKey("course_versions.id"), primary_key=True
        ),
        sa.Column("number", sa.Integer(), primary_key=True),
        sa.Column("par", sa.Integer(), nullable=False),
        sa.Column("stroke_index", sa.Integer(), nullable=False),
        sa.UniqueConstraint(
            "course_version_id", "stroke_index", deferrable=True, initially="DEFERRED"
        ),
    )
    op.create_table(
        "tees",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "course_version_id", sa.Uuid(), sa.ForeignKey("course_versions.id"), nullable=False
        ),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.UniqueConstraint("course_version_id", "name", deferrable=True, initially="DEFERRED"),
    )
    op.create_table(
        "tee_ratings",
        sa.Column("tee_id", sa.Uuid(), sa.ForeignKey("tees.id"), primary_key=True),
        sa.Column("gender", sa.String(), primary_key=True),
        sa.Column("course_rating", sa.Numeric(4, 1), nullable=False),
        sa.Column("slope_rating", sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("tee_ratings")
    op.drop_table("tees")
    op.drop_table("course_holes")
    op.drop_table("course_versions")
    op.drop_table("courses")
