"""The Club Set each user has saved. A Round begins with it, and then has its own."""

from typing import Annotated, get_args

from fastapi import APIRouter, Body
from pydantic import AfterValidator, Field

from golf_journal.auth import CurrentUser
from golf_journal.database import DatabaseSession
from golf_journal.models import Club

router = APIRouter(tags=["club sets"])


def _in_order(clubs: list[Club]) -> list[Club]:
    """Each club once, in the order of `Club`."""
    every_club: tuple[Club, ...] = get_args(Club)
    return [club for club in every_club if club in clubs]


ClubSet = Annotated[list[Club], Field(min_length=1, max_length=14), AfterValidator(_in_order)]
"""The rules of golf allow 14 clubs. They can be sent in any order."""


@router.get("/me/club-set")
def get_club_set(user: CurrentUser) -> ClubSet:
    return user.club_set


@router.put("/me/club-set", status_code=204)
def save_club_set(
    clubs: Annotated[ClubSet, Body()], user: CurrentUser, session: DatabaseSession
) -> None:
    """Only changes what later Rounds begin with."""
    user.club_set = clubs
    session.commit()
