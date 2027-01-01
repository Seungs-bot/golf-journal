"""Who uses the app, and which of them are Admins."""

import uuid
from collections.abc import Sequence
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select

from golf_journal.auth import CurrentAdmin, CurrentUser
from golf_journal.database import DatabaseSession
from golf_journal.models import User

router = APIRouter(tags=["users"])


class Me(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    is_admin: bool


class UserSummary(Me):
    created_at: datetime
    """When they first signed in, which helps to tell apart two users with the same name."""


@router.get("/me", response_model=Me)
def me(user: CurrentUser) -> User:
    return user


@router.get("/users", response_model=list[UserSummary])
def list_users(admin: CurrentAdmin, session: DatabaseSession) -> Sequence[User]:
    return session.scalars(select(User).order_by(func.lower(User.name), User.created_at)).all()


@router.put("/users/{user_id}/admin", status_code=204)
def make_admin(user_id: uuid.UUID, admin: CurrentAdmin, session: DatabaseSession) -> None:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(404, "This user does not exist.")
    user.is_admin = True
    session.commit()
