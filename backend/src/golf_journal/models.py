import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from sqlalchemy import (
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Numeric,
    String,
    UniqueConstraint,
    false,
    func,
    true,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    mapped_column,
    relationship,
)


HolesPlayed = Literal["all", "front_9", "back_9"]
"""Which holes of its Course a Round is played on."""

# fmt: off
Club = Literal[
    "Driver", "3W", "4W", "5W", "7W", "9W",
    "2H", "3H", "4H", "5H", "6H", "7H",
    "2i", "3i", "4i", "5i", "6i", "7i", "8i", "9i",
    "PW", "GW", "SW", "LW", "Putter",
]
# fmt: on
"""Every club that can be recorded, by type and then from longest to shortest."""
STANDARD_CLUB_SET = "{Driver,3W,5W,4H,5i,6i,7i,8i,9i,PW,GW,SW,LW,Putter}"
"""What a new user starts with, as Postgres writes a list."""
StartingPosition = Literal["tee", "fairway", "rough", "bunker", "edge"]
"""Never the green, as putts are not recorded as Strokes."""
StrokeResult = Literal["fairway", "rough", "bunker", "edge", "green", "hazard", "ob", "holed"]
"""`edge` is the edge of the green. `ob` is also a lost ball."""
FirstPuttDistance = Literal["short", "medium", "long"]
"""Under 2m, 2-8m, or over 8m."""


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    """The same id Supabase gives the user."""
    name: Mapped[str]
    is_admin: Mapped[bool] = mapped_column(server_default=false())
    club_set: Mapped[list[Club]] = mapped_column(
        ARRAY(String(6)), server_default=STANDARD_CLUB_SET
    )
    """What each new Round begins with."""
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Course(Base):
    """An Official Course. Its details are in its versions."""

    __tablename__ = "courses"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class CourseVersion(Base):
    """A Course as it was laid out for a time. The highest number is the current version."""

    __tablename__ = "course_versions"
    __table_args__ = (UniqueConstraint("course_id", "number"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    course_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("courses.id"))
    number: Mapped[int]
    name: Mapped[str]
    hole_count: Mapped[int]

    course: Mapped[Course] = relationship()
    holes: Mapped[list["CourseHole"]] = relationship(
        order_by="CourseHole.number", cascade="all, delete-orphan"
    )
    tees: Mapped[list["Tee"]] = relationship(
        order_by="Tee.position", cascade="all, delete-orphan"
    )


class CourseHole(Base):
    __tablename__ = "course_holes"
    # Checked at commit, so that an edit can swap two stroke indexes.
    __table_args__ = (
        UniqueConstraint(
            "course_version_id", "stroke_index", deferrable=True, initially="DEFERRED"
        ),
    )

    course_version_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("course_versions.id"), primary_key=True
    )
    number: Mapped[int] = mapped_column(primary_key=True)
    par: Mapped[int]
    stroke_index: Mapped[int]


class Tee(Base):
    __tablename__ = "tees"
    # Checked at commit, so that an edit can swap two names.
    __table_args__ = (
        UniqueConstraint("course_version_id", "name", deferrable=True, initially="DEFERRED"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    course_version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("course_versions.id"))
    position: Mapped[int]
    """Its place in the Course's list of Tees, from 1."""
    name: Mapped[str]
    course_rating: Mapped[Decimal] = mapped_column(Numeric(4, 1))
    slope_rating: Mapped[int]


class Round(Base):
    __tablename__ = "rounds"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    course_version_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("course_versions.id"))
    played_on: Mapped[date]
    """The date where it is played, which can differ from the date in UTC."""
    holes_played: Mapped[HolesPlayed]
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    course_version: Mapped[CourseVersion] = relationship()

    @property
    def holes(self) -> list[CourseHole]:
        """Those being played, in order."""
        match self.holes_played:
            case "all":
                return self.course_version.holes
            case "front_9":
                return self.course_version.holes[:9]
            case "back_9":
                return self.course_version.holes[9:]


class Scorecard(Base):
    __tablename__ = "scorecards"
    __table_args__ = (UniqueConstraint("round_id", "player_id"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    round_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("rounds.id"))
    player_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    tee_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tees.id"))
    club_set: Mapped[list[Club]] = mapped_column(
        ARRAY(String(6)), server_default=STANDARD_CLUB_SET
    )
    """For choosing from in this Round. Strokes can have a club that was removed from it."""
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    """Holes can still be missing then, and can still be changed."""

    round: Mapped[Round] = relationship()
    tee: Mapped[Tee] = relationship()
    holes: Mapped[list["ScorecardHole"]] = relationship(
        order_by="ScorecardHole.number", cascade="all, delete-orphan"
    )


class ScorecardHole(Base):
    """A hole as last recorded, perhaps only partly. Holes never recorded have no row.

    A Count-only Hole has a stroke count and no Strokes. An undone hole has neither.
    """

    __tablename__ = "scorecard_holes"

    scorecard_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("scorecards.id"), primary_key=True)
    number: Mapped[int] = mapped_column(primary_key=True)
    """Its number on the Course, so the back 9 starts at 10."""
    stroke_count: Mapped[int]
    """So far, with putts and Penalty Strokes."""
    is_complete: Mapped[bool] = mapped_column(server_default=true())
    """Whether the ball is in the hole. Only then does the hole count towards the score."""
    first_putt_distance: Mapped[FirstPuttDistance | None]
    putts: Mapped[int | None]
    """Empty if there were none, and then so is the First Putt Distance."""
    revision: Mapped[int]
    """Goes up each time the Recorder changes the hole, so that an older copy is recognised."""

    strokes: Mapped[list["Stroke"]] = relationship(
        order_by="Stroke.position", cascade="all, delete-orphan", lazy="selectin"
    )


class Stroke(Base):
    """One swing from off the green. Putts are only counted, on the hole."""

    __tablename__ = "strokes"
    __table_args__ = (
        ForeignKeyConstraint(
            ["scorecard_id", "hole_number"],
            ["scorecard_holes.scorecard_id", "scorecard_holes.number"],
        ),
    )

    scorecard_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    hole_number: Mapped[int] = mapped_column(primary_key=True)
    position: Mapped[int] = mapped_column(primary_key=True)
    """Its place in the order played, from 1."""
    club: Mapped[Club]
    starting_position: Mapped[StartingPosition]
    result: Mapped[StrokeResult]
    penalty_strokes: Mapped[int]
    """All those added to this Stroke, including the ones that follow from its result."""
    forward_drop: Mapped[bool]
    """After OB: dropped forward for 2 Penalty Strokes, instead of replaying for 1."""
