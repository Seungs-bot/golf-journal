import uuid

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict
from sqlalchemy import create_engine

from golf_journal.auth import CurrentUser, TokenVerifier
from golf_journal.models import User
from golf_journal.settings import Settings


class Me(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(title="Golf Journal")
    app.state.engine = create_engine(
        settings.database_url,
        pool_pre_ping=True,
        # Supabase's transaction pooler shares connections, so prepared statements would clash.
        connect_args={"prepare_threshold": None},
    )
    app.state.token_verifier = TokenVerifier(settings.supabase_url)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.get("/me", response_model=Me)
    def me(user: CurrentUser) -> User:
        return user

    return app
