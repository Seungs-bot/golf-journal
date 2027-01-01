import uuid
from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.dialects.postgresql import insert

from golf_journal.database import DatabaseSession
from golf_journal.models import User


@dataclass(frozen=True)
class Identity:
    """Who a login token belongs to."""

    user_id: uuid.UUID
    name: str


class TokenVerifier:
    """Checks that a login token was issued by our Supabase project and is still valid."""

    def __init__(self, supabase_url: str) -> None:
        self._issuer = f"{supabase_url}/auth/v1"
        self._keys = jwt.PyJWKClient(f"{self._issuer}/.well-known/jwks.json")

    def verify(self, token: str) -> Identity:
        """Return who the token belongs to, or raise `jwt.PyJWTError`."""
        claims = jwt.decode(
            token,
            self._keys.get_signing_key_from_jwt(token).key,
            # Public-key algorithms only, so nobody can sign a token with a key they can read.
            algorithms=["ES256", "RS256"],
            issuer=self._issuer,
            audience="authenticated",
            options={"require": ["exp", "sub"]},
            # Seconds our clock may differ from Supabase's.
            leeway=30,
        )
        try:
            user_id = uuid.UUID(claims["sub"])
        except ValueError as error:
            raise jwt.InvalidTokenError("The user id is not a UUID") from error
        profile = claims.get("user_metadata") or {}
        name = str(profile.get("full_name") or profile.get("name") or "Golfer")
        return Identity(user_id, name)


_bearer = HTTPBearer(auto_error=False, description="Supabase access token")


def _current_user(
    request: Request,
    session: DatabaseSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    unauthorized = HTTPException(401, "Sign in to continue", {"WWW-Authenticate": "Bearer"})
    if credentials is None:
        raise unauthorized
    verifier: TokenVerifier = request.app.state.token_verifier
    try:
        identity = verifier.verify(credentials.credentials)
    except jwt.PyJWKClientConnectionError as error:
        raise HTTPException(503, "Sign-in could not be checked. Try again.") from error
    except jwt.PyJWTError as error:
        raise unauthorized from error

    if user := session.get(User, identity.user_id):
        return user
    # Two first requests can arrive together, so the second must not fail.
    session.execute(
        insert(User).values(id=identity.user_id, name=identity.name).on_conflict_do_nothing()
    )
    session.commit()
    return session.get_one(User, identity.user_id)


CurrentUser = Annotated[User, Depends(_current_user)]
"""The signed-in user. Any endpoint that takes one rejects requests without a valid token."""


def _current_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise HTTPException(403, "Only an Admin can do this.")
    return user


CurrentAdmin = Annotated[User, Depends(_current_admin)]
"""The signed-in user, who must be an Admin."""
