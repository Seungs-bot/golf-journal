from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine

from golf_journal import club_sets, courses, rounds, users
from golf_journal.auth import TokenVerifier
from golf_journal.settings import Settings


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
    app.include_router(users.router)
    app.include_router(club_sets.router)
    app.include_router(courses.router)
    app.include_router(rounds.router)
    return app
