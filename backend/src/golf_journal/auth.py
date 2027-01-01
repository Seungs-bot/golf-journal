import uuid
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.dialects.postgresql import insert

from golf_journal.database import Database
from golf_journal.models import User


class TokenVerifier:
    """Checks that a login token was issued by our Supabase project and is still valid."""

    def __init__(self, supabase_url: str) -> None:
        self._issuer = f"{supabase_url}/auth/v1"
        self._keys = jwt.PyJWKClient(f"{self._issuer}/.well-known/jwks.json")

    def verify(self, token: str) -> dict[str, Any]:
        """Return the token's claims, or raise `jwt.PyJWTError`."""
        return jwt.decode(
            token,
            self._keys.get_signing_key_from_jwt(token).key,
            # Public-key algorithms only, so nobody can sign a token with a key they can read.
            algorithms=["ES256", "RS256"],
            issuer=self._issuer,
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )


_bearer = HTTPBearer(auto_error=False, description="Supabase access token")


def _current_user(
    request: Request,
    database: Database,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    unauthorized = HTTPException(401, "Sign in to continue", {"WWW-Authenticate": "Bearer"})
    if credentials is None:
        raise unauthorized
    verifier: TokenVerifier = request.app.state.token_verifier
    try:
        claims = verifier.verify(credentials.credentials)
        user_id = uuid.UUID(claims["sub"])
    except jwt.PyJWKClientConnectionError as error:
        raise HTTPException(503, "Sign-in could not be checked. Try again.") from error
    except (jwt.PyJWTError, ValueError) as error:
        raise unauthorized from error

    if user := database.get(User, user_id):
        return user
    # Two first requests can arrive together, so the second must not fail.
    database.execute(
        insert(User).values(id=user_id, name=_name(claims)).on_conflict_do_nothing()
    )
    database.commit()
    return database.get_one(User, user_id)


def _name(claims: dict[str, Any]) -> str:
    profile = claims.get("user_metadata") or {}
    return str(profile.get("full_name") or profile.get("name") or "Golfer")


CurrentUser = Annotated[User, Depends(_current_user)]
"""The signed-in user. Any endpoint that takes one rejects requests without a valid token."""
