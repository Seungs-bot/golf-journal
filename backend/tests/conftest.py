import json
import shutil
import socket
import subprocess
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from alembic import command
from alembic.config import Config
from golf_journal.app import create_app
from golf_journal.settings import Settings

BACKEND = Path(__file__).parents[1]
POSTGRES_INSTALLS = ["C:/Program Files/PostgreSQL/*/bin", "/usr/lib/postgresql/*/bin"]

# What Supabase sets up before we get there: the two roles its browser API uses,
# which are given full access to every new table in `public`.
SUPABASE_SETUP = """
    create role anon nologin;
    create role authenticated nologin;
    alter default privileges in schema public
        grant all on tables to anon, authenticated;
    alter default privileges in schema public
        grant all on sequences to anon, authenticated;
"""


def postgres_bin() -> Path:
    if on_path := shutil.which("initdb"):
        return Path(on_path).parent
    installs = [
        folder
        for pattern in POSTGRES_INSTALLS
        for folder in Path(Path(pattern).anchor).glob(
            str(Path(pattern).relative_to(Path(pattern).anchor))
        )
    ]
    if not installs:
        pytest.exit("The tests need PostgreSQL installed: initdb was not found.")
    return max(installs, key=lambda folder: int(folder.parent.name))


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port: int = s.getsockname()[1]
        return port


@pytest.fixture(scope="session")
def database_url(tmp_path_factory: pytest.TempPathFactory) -> Iterator[str]:
    """A throwaway Postgres server, separate from any already running."""
    bin_folder = postgres_bin()
    folder = tmp_path_factory.mktemp("postgres")
    data, port = folder / "data", free_port()
    subprocess.run(
        [bin_folder / "initdb", "-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8"],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    options = f"-p {port} -h 127.0.0.1 -F -c unix_socket_directories="
    subprocess.run(
        [bin_folder / "pg_ctl", "start", "-w", "-D", data, "-l", folder / "log", "-o", options],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    try:
        url = f"postgresql://postgres@127.0.0.1:{port}/postgres"
        with psycopg.connect(url) as connection:
            connection.execute(SUPABASE_SETUP)
        yield url
    finally:
        subprocess.run(
            [bin_folder / "pg_ctl", "stop", "-m", "immediate", "-D", data],
            check=True,
            stdout=subprocess.DEVNULL,
        )


class SupabaseAuth:
    """Stands in for Supabase's login service: publishes its public key and signs tokens."""

    def __init__(self) -> None:
        self.key = ec.generate_private_key(ec.SECP256R1())
        public_key = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(self.key.public_key()))
        keys = json.dumps({"keys": [public_key | {"kid": "key-1", "alg": "ES256", "use": "sig"}]})

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                found = self.path == "/auth/v1/.well-known/jwks.json"
                self.send_response(200 if found else 404)
                self.end_headers()
                self.wfile.write(keys.encode() if found else b"")

            def log_message(self, format: str, *args: Any) -> None:
                pass

        self.server = HTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def claims(self, user_id: uuid.UUID, name: str) -> dict[str, Any]:
        # Shape from https://supabase.com/docs/guides/auth/jwt-fields
        now = int(time.time())
        return {
            "iss": f"{self.url}/auth/v1",
            "aud": "authenticated",
            "sub": str(user_id),
            "iat": now,
            "exp": now + 3600,
            "role": "authenticated",
            "is_anonymous": False,
            "email": "golfer@example.com",
            "app_metadata": {"provider": "google", "providers": ["google"]},
            "user_metadata": {"full_name": name, "name": name},
        }

    def sign(self, claims: dict[str, Any], key: Any = None, algorithm: str = "ES256") -> str:
        return jwt.encode(claims, key or self.key, algorithm, headers={"kid": "key-1"})


@pytest.fixture(scope="session")
def supabase() -> Iterator[SupabaseAuth]:
    auth = SupabaseAuth()
    yield auth
    auth.server.shutdown()


@pytest.fixture(scope="session")
def settings(database_url: str, supabase: SupabaseAuth) -> Settings:
    return Settings(
        database_url=database_url,
        supabase_url=supabase.url,
        frontend_origin="http://localhost:5173",
    )


@pytest.fixture(scope="session")
def migrations(settings: Settings) -> Config:
    """The database after `alembic upgrade head`, and the config to run more commands."""
    config = Config(BACKEND / "alembic.ini")
    config.attributes["database_url"] = settings.database_url
    command.upgrade(config, "head")
    return config


@pytest.fixture
def client(settings: Settings, migrations: Config) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture
def sign_in(supabase: SupabaseAuth) -> Callable[..., dict[str, str]]:
    """Request headers for a signed-in golfer."""

    def headers(user_id: uuid.UUID, name: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {supabase.sign(supabase.claims(user_id, name))}"}

    return headers
