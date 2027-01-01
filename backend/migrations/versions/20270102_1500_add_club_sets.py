"""Add Club Sets"""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

# Until now every user and Round had exactly these clubs.
STANDARD = "{Driver,3W,5W,4H,5i,6i,7i,8i,9i,PW,GW,SW,LW,Putter}"


def upgrade() -> None:
    for table in ("users", "scorecards"):
        op.add_column(
            table,
            sa.Column(
                "club_set",
                postgresql.ARRAY(sa.String(length=6)),
                server_default=STANDARD,
                nullable=False,
            ),
        )


def downgrade() -> None:
    op.drop_column("scorecards", "club_set")
    op.drop_column("users", "club_set")
