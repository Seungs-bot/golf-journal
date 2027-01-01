"""Rounds and their Scorecards. At this stage only the Player can see or record theirs."""

import uuid
from datetime import date
from typing import Annotated, Self

from fastapi import APIRouter, Body, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert

from golf_journal.auth import CurrentUser
from golf_journal.club_sets import ClubSet
from golf_journal.courses import HoleDetails, SavedTee, current_version
from golf_journal.database import DatabaseSession
from golf_journal.models import (
    Club,
    Course,
    CourseVersion,
    FirstPuttDistance,
    HolesPlayed,
    Round,
    Scorecard,
    ScorecardHole,
    StartingPosition,
    Stroke,
    StrokeResult,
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
    club_set: ClubSet | None = None
    """Leave out for the one the golfer has saved."""


class NumberedHole(HoleDetails):
    number: int


class StrokeDetails(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    club: Club
    starting_position: StartingPosition
    result: StrokeResult
    penalty_strokes: Annotated[int, Field(ge=0, le=20)]
    """All those added to this Stroke, including the ones that follow from its result."""
    forward_drop: bool
    """After OB: dropped forward for 2 Penalty Strokes, instead of replaying for 1."""

    @model_validator(mode="after")
    def _check_the_penalty(self) -> Self:
        if self.forward_drop and self.result != "ob":
            raise ValueError("Only OB or a lost ball can be followed by the forward drop.")
        if self.result == "ob":
            lowest = 2 if self.forward_drop else 1
        else:
            lowest = 1 if self.result == "hazard" else 0
        if self.penalty_strokes < lowest:
            raise ValueError(f"This Stroke adds at least {lowest}.")
        return self


class Putting(BaseModel):
    first_putt_distance: FirstPuttDistance
    putts: Annotated[int, Field(ge=1, le=30)]


class RecordedHole(BaseModel):
    """A whole hole, as the Recorder sends it, finished or not.

    It has Strokes, or only a stroke count, or neither if everything on it was undone.
    """

    revision: Annotated[int, Field(ge=1, le=1_000_000)]
    """Higher each time the Recorder changes the hole."""
    based_on: Annotated[int, Field(ge=0)] | None = None
    """The newest saved revision this phone knew of, or 0 for none.

    A newer one came from another phone, and is kept. Optional only because phones can still run a
    version of the app that does not send it.
    """
    stroke_count: Annotated[int, Field(ge=1, le=30)] | None = None
    """Only for a Count-only Hole. Strokes are counted here."""
    strokes: Annotated[list[StrokeDetails], Field(max_length=50)] = []
    """In the order played, without putts."""
    putting: Putting | None = None
    """Leave out until the ball is holed, or if it was holed from off the green."""

    @model_validator(mode="after")
    def _check_the_strokes_fit_together(self) -> Self:
        if self.strokes and self.stroke_count is not None:
            raise ValueError("Send Strokes or a stroke count, not both.")
        if self.strokes and self.strokes[0].starting_position != "tee":
            raise ValueError("The first Stroke is from the tee.")
        if any(stroke.result in ("green", "holed") for stroke in self.strokes[:-1]):
            raise ValueError("After the green come putts, and after the hole nothing.")
        if self.putting and self._last_result() != "green":
            raise ValueError("Putting starts once a Stroke finishes on the green.")
        return self

    def _last_result(self) -> StrokeResult | None:
        return self.strokes[-1].result if self.strokes else None

    def total(self) -> int:
        """The strokes so far, with putts and Penalty Strokes."""
        if self.stroke_count is not None:
            return self.stroke_count
        putts = self.putting.putts if self.putting else 0
        return len(self.strokes) + sum(stroke.penalty_strokes for stroke in self.strokes) + putts

    def is_complete(self) -> bool:
        return (
            self.stroke_count is not None
            or self.putting is not None
            or self._last_result() == "holed"
        )


class SavedHole(BaseModel):
    number: int
    revision: int
    stroke_count: int
    """So far, with putts and Penalty Strokes."""
    strokes: list[StrokeDetails]
    """None on a Count-only Hole, or if everything was undone."""
    putting: Putting | None
    is_complete: bool
    """Whether the ball is in the hole. Only then does the hole count towards the score."""

    @classmethod
    def from_hole(cls, hole: ScorecardHole) -> Self:
        return cls(
            number=hole.number,
            revision=hole.revision,
            stroke_count=hole.stroke_count,
            strokes=[StrokeDetails.model_validate(stroke) for stroke in hole.strokes],
            putting=Putting(first_putt_distance=hole.first_putt_distance, putts=hole.putts)
            if hole.first_putt_distance and hole.putts
            else None,
            is_complete=hole.is_complete,
        )


class SavedScorecard(BaseModel):
    id: uuid.UUID
    is_finished: bool
    """Holes can still be missing, and then it does not count towards handicaps."""
    club_set: list[Club]
    """Strokes can have a club that was removed from it."""
    holes: list[SavedHole]
    """Only those recorded so far, even if only partly."""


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
            holes=[NumberedHole.model_validate(hole) for hole in round_.holes],
            scorecard=SavedScorecard(
                id=scorecard.id,
                is_finished=scorecard.finished_at is not None,
                club_set=scorecard.club_set,
                holes=[SavedHole.from_hole(hole) for hole in scorecard.holes],
            ),
        )


class RoundSummary(BaseModel):
    id: uuid.UUID
    course_name: str
    played_on: date
    hole_count: int
    holes_completed: int
    stroke_count: int
    """Of the completed holes."""
    is_finished: bool
    """Whether the user has finished their Scorecard, perhaps with holes missing."""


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
        club_set=choices.club_set or user.club_set,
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
            Scorecard.finished_at,
            func.count(ScorecardHole.number),
            func.coalesce(func.sum(ScorecardHole.stroke_count), 0),
        )
        .select_from(Scorecard)
        .join(Scorecard.round)
        .join(Round.course_version)
        .outerjoin(Scorecard.holes.and_(ScorecardHole.is_complete))
        .where(Scorecard.player_id == user.id)
        .group_by(Round.id, CourseVersion.id, Scorecard.id)
        .order_by(Round.played_on.desc(), Round.created_at.desc())
    )
    return [
        RoundSummary(
            id=round_.id,
            course_name=version.name,
            played_on=round_.played_on,
            hole_count=version.hole_count if round_.holes_played == "all" else 9,
            holes_completed=holes_completed,
            stroke_count=stroke_count,
            is_finished=finished_at is not None,
        )
        for round_, version, finished_at, holes_completed, stroke_count in rows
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
    hole: RecordedHole,
    user: CurrentUser,
    session: DatabaseSession,
) -> SavedHole:
    """Save a hole, unless the one here is newer or unknown to the sender. Returns the saved one.

    So a hole can be sent twice, or arrive after a later change to it, without harm. Nor does one
    recorded without signal replace what another phone saved meanwhile.
    """
    scorecard = _lock_own_scorecard(session, scorecard_id, user)
    if number not in (played.number for played in scorecard.round.holes):
        raise HTTPException(404, "This hole is not part of the Round.")
    sent = insert(ScorecardHole).values(
        scorecard_id=scorecard.id,
        number=number,
        stroke_count=hole.total(),
        is_complete=hole.is_complete(),
        first_putt_distance=hole.putting.first_putt_distance if hole.putting else None,
        putts=hole.putting.putts if hole.putting else None,
        revision=hole.revision,
    )
    may_replace = ScorecardHole.revision < sent.excluded.revision
    if hole.based_on is not None:
        may_replace &= ScorecardHole.revision <= hole.based_on
    is_saved = session.scalar(
        sent.on_conflict_do_update(
            index_elements=[ScorecardHole.scorecard_id, ScorecardHole.number],
            set_=dict(sent.excluded.items()),
            where=may_replace,
        ).returning(ScorecardHole.number)
    )
    saved = session.get_one(ScorecardHole, (scorecard.id, number), populate_existing=True)
    if is_saved is not None:
        # The row stays locked until the commit, so two copies cannot mix their Strokes.
        saved.strokes = [
            Stroke(position=position, **stroke.model_dump())
            for position, stroke in enumerate(hole.strokes, start=1)
        ]
    session.commit()
    return SavedHole.from_hole(saved)


@router.put("/scorecards/{scorecard_id}/club-set", status_code=204)
def change_club_set(
    scorecard_id: uuid.UUID,
    clubs: Annotated[ClubSet, Body()],
    user: CurrentUser,
    session: DatabaseSession,
) -> None:
    """Change the clubs for this Round only. Strokes already recorded stay as they are."""
    _lock_own_scorecard(session, scorecard_id, user).club_set = clubs
    session.commit()


@router.put("/scorecards/{scorecard_id}/finished", status_code=204)
def finish_scorecard(scorecard_id: uuid.UUID, user: CurrentUser, session: DatabaseSession) -> None:
    """Finish a Scorecard, even with holes missing. Its holes can still be changed afterwards."""
    scorecard = _lock_own_scorecard(session, scorecard_id, user)
    if scorecard.finished_at is None:
        scorecard.finished_at = func.now()
    session.commit()


@router.delete("/scorecards/{scorecard_id}", status_code=204)
def delete_scorecard(scorecard_id: uuid.UUID, user: CurrentUser, session: DatabaseSession) -> None:
    """Delete the user's own Scorecard, and the Round too if nobody else has one in it."""
    scorecard = _lock_own_scorecard(session, scorecard_id, user, to_delete=True)
    # If two Players delete theirs at once, the second waits here and sees the first one gone.
    round_ = session.get_one(Round, scorecard.round_id, with_for_update=True)
    session.delete(scorecard)
    session.flush()
    if not session.scalar(select(Scorecard.id).where(Scorecard.round_id == round_.id).limit(1)):
        session.delete(round_)
    session.commit()


def _lock_own_scorecard(
    session: DatabaseSession, scorecard_id: uuid.UUID, user: User, *, to_delete: bool = False
) -> Scorecard:
    """The Scorecard, locked so that a deletion and any other change wait for each other."""
    scorecard = session.get(
        Scorecard,
        scorecard_id,
        with_for_update=True if to_delete else {"read": True, "key_share": True},
    )
    # The same answer either way, so that nobody learns which Scorecards exist.
    if scorecard is None or scorecard.player_id != user.id:
        raise HTTPException(404, "This Scorecard does not exist.")
    return scorecard
