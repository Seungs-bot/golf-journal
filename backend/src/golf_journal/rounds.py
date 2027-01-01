"""Rounds and their Scorecards. At this stage only the Player can see or record theirs."""

import uuid
from datetime import date
from typing import Annotated, Self

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from golf_journal.auth import CurrentUser
from golf_journal.courses import HoleDetails, SavedTee, current_version
from golf_journal.database import DatabaseSession
from golf_journal.models import (
    Course,
    CourseHole,
    CourseVersion,
    HolesPlayed,
    Round,
    Scorecard,
    ScorecardHole,
    User,
)

router = APIRouter(tags=["rounds"])


class RoundChoices(BaseModel):
    """What a golfer chooses to start a Round."""

    course_id: uuid.UUID
    tee_id: uuid.UUID
    holes_played: HolesPlayed
    played_on: date
    """Today where the golfer is, which the server cannot know."""


class NumberedHole(HoleDetails):
    number: int


class CountOnlyHole(BaseModel):
    """A whole hole, as the Recorder sends it."""

    model_config = ConfigDict(from_attributes=True)

    stroke_count: Annotated[int, Field(ge=1, le=30)]
    revision: Annotated[int, Field(ge=1, le=1_000_000)]
    """Higher each time the Recorder changes the hole."""


class SavedHole(CountOnlyHole):
    number: int


class SavedScorecard(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    holes: list[SavedHole]
    """Only those recorded so far."""


class SavedRound(BaseModel):
    id: uuid.UUID
    course_name: str
    played_on: date
    tee: SavedTee
    holes: list[NumberedHole]
    """Those being played, in order."""
    scorecard: SavedScorecard

    @classmethod
    def from_scorecard(cls, scorecard: Scorecard) -> Self:
        round_ = scorecard.round
        return cls(
            id=round_.id,
            course_name=round_.course_version.name,
            played_on=round_.played_on,
            tee=SavedTee.model_validate(scorecard.tee),
            holes=[
                NumberedHole.model_validate(hole)
                for hole in _holes_of(round_.course_version, round_.holes_played)
            ],
            scorecard=SavedScorecard.model_validate(scorecard),
        )


class RoundSummary(BaseModel):
    id: uuid.UUID
    course_name: str
    played_on: date
    hole_count: int
    holes_recorded: int
    stroke_count: int


@router.post("/rounds", status_code=201)
def start_round(choices: RoundChoices, user: CurrentUser, session: DatabaseSession) -> SavedRound:
    # Waits for an edit of the Course to finish, as it could remove the Tee.
    session.get(Course, choices.course_id, with_for_update={"read": True})
    version = current_version(session, choices.course_id)
    tee = next((tee for tee in version.tees if tee.id == choices.tee_id), None)
    if tee is None:
        raise HTTPException(409, "This Course no longer has that Tee. Choose the Course again.")
    if choices.holes_played != "all" and version.hole_count != 18:
        raise HTTPException(409, "This Course has only 9 holes. Choose the Course again.")
    scorecard = Scorecard(
        round=Round(
            course_version=version,
            played_on=choices.played_on,
            holes_played=choices.holes_played,
            created_by=user.id,
        ),
        player_id=user.id,
        tee=tee,
    )
    session.add(scorecard)
    session.commit()
    return SavedRound.from_scorecard(scorecard)


@router.get("/rounds")
def list_rounds(user: CurrentUser, session: DatabaseSession) -> list[RoundSummary]:
    """The user's own Rounds, newest first."""
    rows = session.execute(
        select(
            Round,
            CourseVersion,
            func.count(ScorecardHole.number),
            func.coalesce(func.sum(ScorecardHole.stroke_count), 0),
        )
        .select_from(Scorecard)
        .join(Scorecard.round)
        .join(Round.course_version)
        .outerjoin(Scorecard.holes)
        .where(Scorecard.player_id == user.id)
        .group_by(Round.id, CourseVersion.id)
        .order_by(Round.played_on.desc(), Round.created_at.desc())
    )
    return [
        RoundSummary(
            id=round_.id,
            course_name=version.name,
            played_on=round_.played_on,
            hole_count=version.hole_count if round_.holes_played == "all" else 9,
            holes_recorded=holes_recorded,
            stroke_count=stroke_count,
        )
        for round_, version, holes_recorded, stroke_count in rows
    ]


@router.get("/rounds/{round_id}")
def get_round(round_id: uuid.UUID, user: CurrentUser, session: DatabaseSession) -> SavedRound:
    scorecard = session.scalar(
        select(Scorecard).where(Scorecard.round_id == round_id, Scorecard.player_id == user.id)
    )
    if scorecard is None:
        raise HTTPException(404, "This Round does not exist.")
    return SavedRound.from_scorecard(scorecard)


@router.put("/scorecards/{scorecard_id}/holes/{number}")
def save_hole(
    scorecard_id: uuid.UUID,
    number: int,
    hole: CountOnlyHole,
    user: CurrentUser,
    session: DatabaseSession,
) -> SavedHole:
    """Save a hole, unless a newer revision is here already. Returns what is now saved.

    So a hole can be sent twice, or arrive after a later change to it, without harm.
    """
    scorecard = _own_scorecard(session, scorecard_id, user)
    round_ = scorecard.round
    if number not in (hole.number for hole in _holes_of(round_.course_version, round_.holes_played)):
        raise HTTPException(404, "This hole is not part of the Round.")
    sent = insert(ScorecardHole).values(
        scorecard_id=scorecard.id, number=number, **hole.model_dump()
    )
    session.execute(
        sent.on_conflict_do_update(
            index_elements=[ScorecardHole.scorecard_id, ScorecardHole.number],
            set_=dict(sent.excluded.items()),
            where=ScorecardHole.revision < sent.excluded.revision,
        )
    )
    session.commit()
    return SavedHole.model_validate(session.get_one(ScorecardHole, (scorecard.id, number)))


def _own_scorecard(session: DatabaseSession, scorecard_id: uuid.UUID, user: User) -> Scorecard:
    scorecard = session.get(Scorecard, scorecard_id)
    # The same answer either way, so that nobody learns which Scorecards exist.
    if scorecard is None or scorecard.player_id != user.id:
        raise HTTPException(404, "This Scorecard does not exist.")
    return scorecard


def _holes_of(version: CourseVersion, holes_played: HolesPlayed) -> list[CourseHole]:
    match holes_played:
        case "all":
            return version.holes
        case "front_9":
            return version.holes[:9]
        case "back_9":
            return version.holes[9:]
