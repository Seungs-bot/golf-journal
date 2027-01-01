from pathlib import Path
from typing import Annotated

from pydantic import AfterValidator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _use_psycopg(url: str) -> str:
    """Accept the address as Supabase shows it, and name the driver SQLAlchemy should use."""
    return url.replace("postgresql://", "postgresql+psycopg://", 1)


def _without_trailing_slash(url: str) -> str:
    return url.rstrip("/")


class Settings(BaseSettings):
    """Read from environment variables or `backend/.env`. See `.env.example`."""

    model_config = SettingsConfigDict(
        env_file=Path(__file__).parents[2] / ".env",
        # Report a setting left blank as missing, without printing the others, which are secret.
        env_ignore_empty=True,
        hide_input_in_errors=True,
    )

    database_url: Annotated[str, AfterValidator(_use_psycopg)]
    supabase_url: Annotated[str, AfterValidator(_without_trailing_slash)]
    frontend_origin: Annotated[str, AfterValidator(_without_trailing_slash)]
