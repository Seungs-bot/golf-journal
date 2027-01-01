import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from sqlalchemy import DateTime, ForeignKey, Numeric, String, UniqueConstraint, false, func
from sqlalchemy.orm import (
    DeclarativeBase,
    Mapped,
    attribute_keyed_dict,
    mapped_column,
    relationship,
)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    """The same id Supabase gives the user."""
    name: Mapped[str]
    is_admin: Mapped[bool] = mapped_column(server_default=false())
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


Gender = Literal["men", "women"]
"""Whose ratings they are."""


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

    ratings: Mapped[dict[Gender, "TeeRating"]] = relationship(
        collection_class=attribute_keyed_dict("gender"), cascade="all, delete-orphan"
    )


class TeeRating(Base):
    __tablename__ = "tee_ratings"

    tee_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("tees.id"), primary_key=True)
    gender: Mapped[Gender] = mapped_column(String, primary_key=True)
    """A Tee has ratings for men, women or both."""
    course_rating: Mapped[Decimal] = mapped_column(Numeric(4, 1))
    slope_rating: Mapped[int]
