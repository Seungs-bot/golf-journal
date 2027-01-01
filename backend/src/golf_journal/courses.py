"""Official Courses: everyone can view them, and Admins add and edit them."""

import uuid
from collections.abc import Iterator
from decimal import Decimal
from typing import Annotated, Self

from fastapi import APIRouter, HTTPException
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    StringConstraints,
    ValidationError,
    ValidatorFunctionWrapHandler,
    WrapValidator,
    model_validator,
)
from pydantic_core import InitErrorDetails, PydanticCustomError
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on

from golf_journal.auth import CurrentAdmin, CurrentUser
from golf_journal.database import DatabaseSession
from golf_journal.models import Course, CourseHole, CourseVersion, Round, Scorecard, Tee

router = APIRouter(tags=["courses"])

# Wide enough for any real Course, yet they catch most ratings for the wrong number of holes.
COURSE_RATING_RANGES = {9: (20, 45), 18: (45, 90)}


def _explained(message: str) -> WrapValidator:
    """Say what to enter, whatever is wrong with the value, instead of Pydantic's own message."""

    def validate(value: object, check: ValidatorFunctionWrapHandler) -> object:
        try:
            return check(value)
        except ValidationError as error:
            raise PydanticCustomError("course_details", message) from error

    return WrapValidator(validate)


Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
    _explained("Enter a name of up to 100 characters."),
]
Par = Annotated[int, Field(ge=3, le=6), _explained("Enter a par from 3 to 6.")]
StrokeIndex = Annotated[
    int, Field(ge=1, le=18), _explained("Enter a stroke index from 1 to 18.")
]
CourseRating = Annotated[
    Decimal,
    Field(gt=0, max_digits=4, decimal_places=1),
    _explained("Enter a Course Rating such as 71.4."),
    PlainSerializer(float, return_type=float),
]
# The limits are those of the World Handicap System.
SlopeRating = Annotated[
    int, Field(ge=55, le=155), _explained("Enter a Slope Rating from 55 to 155.")
]


Problem = tuple[tuple[str | int, ...], str]
"""Where in the details something is wrong, and what to do about it."""


class HoleDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    par: Par
    stroke_index: StrokeIndex


class TeeDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID | None = None
    """Which Tee of the Course this edits. Leave out for a new one."""
    name: Name
    course_rating: CourseRating
    slope_rating: SlopeRating


class CourseDetails(BaseModel):
    """What an Admin enters. Everything is compulsory, so that every Round there can count."""

    name: Name
    holes: list[HoleDetails]
    """In the order played."""
    tees: list[TeeDetails]

    @model_validator(mode="after")
    def _check_the_details_fit_together(self) -> Self:
        problems = [*self._hole_problems(), *self._tee_problems()]
        if problems:
            raise ValidationError.from_exception_data(
                "CourseDetails",
                [
                    InitErrorDetails(
                        type=PydanticCustomError("course_details", message), loc=place, input=None
                    )
                    for place, message in problems
                ],
            )
        return self

    def _hole_problems(self) -> Iterator[Problem]:
        hole_count = len(self.holes)
        if hole_count not in COURSE_RATING_RANGES:
            yield ("holes",), "A Course has 9 or 18 holes."
            return
        used: dict[int, int] = {}
        for i, hole in enumerate(self.holes):
            index, place = hole.stroke_index, ("holes", i, "stroke_index")
            if index > hole_count:
                yield place, f"Enter a stroke index from 1 to {hole_count}."
            elif index in used:
                yield place, f"{index} is already used on hole {used[index]}."
            else:
                used[index] = i + 1

    def _tee_problems(self) -> Iterator[Problem]:
        if not self.tees:
            yield ("tees",), "Add at least one Tee."
        names = set()
        for i, tee in enumerate(self.tees):
            if tee.name.casefold() in names:
                yield ("tees", i, "name"), "This name is already used by another Tee."
            names.add(tee.name.casefold())
            if (hole_count := len(self.holes)) not in COURSE_RATING_RANGES:
                continue
            lowest, highest = COURSE_RATING_RANGES[hole_count]
            if not lowest <= tee.course_rating <= highest:
                yield (
                    ("tees", i, "course_rating"),
                    f"Enter a Course Rating from {lowest} to {highest} for {hole_count} holes.",
                )


class SavedTee(TeeDetails):
    id: uuid.UUID


class SavedCourse(BaseModel):
    id: uuid.UUID
    version: int
    name: str
    holes: list[HoleDetails]
    tees: list[SavedTee]

    @classmethod
    def from_version(cls, version: CourseVersion) -> Self:
        return cls(
            id=version.course_id,
            version=version.number,
            name=version.name,
            holes=[HoleDetails.model_validate(hole) for hole in version.holes],
            tees=[SavedTee.model_validate(tee) for tee in version.tees],
        )


class CourseSummary(BaseModel):
    id: uuid.UUID
    name: str
    hole_count: int


@router.get("/courses")
def list_courses(user: CurrentUser, session: DatabaseSession) -> list[CourseSummary]:
    current_versions = session.scalars(
        select(CourseVersion)
        .ext(distinct_on(CourseVersion.course_id))
        .order_by(CourseVersion.course_id, CourseVersion.number.desc())
    )
    return [
        CourseSummary(id=version.course_id, name=version.name, hole_count=version.hole_count)
        for version in sorted(current_versions, key=lambda version: version.name.casefold())
    ]


@router.get("/courses/{course_id}")
def get_course(course_id: uuid.UUID, user: CurrentUser, session: DatabaseSession) -> SavedCourse:
    return SavedCourse.from_version(current_version(session, course_id))


@router.post("/courses", status_code=201)
def add_course(
    details: CourseDetails, admin: CurrentAdmin, session: DatabaseSession
) -> SavedCourse:
    version = CourseVersion(course=Course(), number=1)
    _fill_in(version, details)
    session.add(version)
    session.commit()
    return SavedCourse.from_version(version)


@router.put("/courses/{course_id}")
def edit_course(
    course_id: uuid.UUID, details: CourseDetails, admin: CurrentAdmin, session: DatabaseSession
) -> SavedCourse:
    # Two edits at once would mix their Tees and holes, so the second waits for the first.
    session.get(Course, course_id, with_for_update=True)
    version = current_version(session, course_id)
    _check_rounds_keep_what_they_need(session, version, details)
    _fill_in(version, details)
    session.commit()
    return SavedCourse.from_version(version)


def current_version(session: DatabaseSession, course_id: uuid.UUID) -> CourseVersion:
    """The Course as it is now, or a 404."""
    version = session.scalar(
        select(CourseVersion)
        .where(CourseVersion.course_id == course_id)
        .order_by(CourseVersion.number.desc())
        .limit(1)
    )
    if version is None:
        raise HTTPException(404, "This Course does not exist.")
    return version


def _check_rounds_keep_what_they_need(
    session: DatabaseSession, version: CourseVersion, details: CourseDetails
) -> None:
    if len(details.holes) != version.hole_count and session.scalar(
        select(Round.id).where(Round.course_version_id == version.id).limit(1)
    ):
        raise HTTPException(
            409, "This Course has been played, so its number of holes cannot change."
        )
    kept = {tee.id for tee in details.tees}
    removed = [tee.id for tee in version.tees if tee.id not in kept]
    played = session.scalar(
        select(Tee)
        .where(Tee.id.in_(removed), Tee.id.in_(select(Scorecard.tee_id)))
        .order_by(Tee.position)
        .limit(1)
    )
    if played:
        raise HTTPException(
            409, f"The {played.name} Tee has been played, so it cannot be removed."
        )


def _fill_in(version: CourseVersion, details: CourseDetails) -> None:
    """Make the version match the details. A Tee that is kept stays the same record."""
    version.name = details.name
    version.hole_count = len(details.holes)
    version.holes = [
        CourseHole(number=number, par=hole.par, stroke_index=hole.stroke_index)
        for number, hole in enumerate(details.holes, start=1)
    ]
    saved_tees = {tee.id: tee for tee in version.tees}
    tees = []
    for position, entered in enumerate(details.tees, start=1):
        tee = (saved_tees.pop(entered.id, None) if entered.id else None) or Tee()
        tee.position = position
        tee.name = entered.name
        tee.course_rating = entered.course_rating
        tee.slope_rating = entered.slope_rating
        tees.append(tee)
    version.tees = tees
