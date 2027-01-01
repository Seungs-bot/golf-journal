import uuid
from collections.abc import Callable

from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from conftest import SupabaseAuth


def test_only_a_genuine_login_token_gets_in_and_the_first_one_creates_the_user(
    client: TestClient, supabase: SupabaseAuth, sign_in: Callable[..., dict[str, str]]
) -> None:
    seri, inbee = uuid.uuid4(), uuid.uuid4()
    genuine = supabase.claims(seri, "Seri Pak")

    rejected = {
        "no token": None,
        "not a token": "nonsense",
        "expired": supabase.sign(genuine | {"exp": genuine["iat"] - 60}),
        "never expires": supabase.sign({k: v for k, v in genuine.items() if k != "exp"}),
        "another project": supabase.sign(genuine | {"iss": "https://other.supabase.co/auth/v1"}),
        "not for signed-in users": supabase.sign(genuine | {"aud": "anon"}),
        "forged key": supabase.sign(genuine, key=ec.generate_private_key(ec.SECP256R1())),
        "shared secret": supabase.sign(genuine, key="s" * 32, algorithm="HS256"),
        "no user id": supabase.sign({k: v for k, v in genuine.items() if k != "sub"}),
        "user id is not a UUID": supabase.sign(genuine | {"sub": "seri"}),
    }
    for reason, token in rejected.items():
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        assert client.get("/me", headers=headers).status_code == 401, reason

    first = client.get("/me", headers=sign_in(seri, "Seri Pak"))
    assert first.status_code == 200
    assert first.json() == {"id": str(seri), "name": "Seri Pak", "is_admin": False}

    # Supabase's clock can be slightly ahead of ours.
    just_ahead = supabase.sign(genuine | {"iat": genuine["iat"] + 5})
    response = client.get("/me", headers={"Authorization": f"Bearer {just_ahead}"})
    assert response.status_code == 200

    # The record made by the first sign-in is reused, so a later Google name does not replace it.
    assert client.get("/me", headers=sign_in(seri, "Renamed")).json() == first.json()
    assert client.get("/me", headers=sign_in(inbee, "Inbee Park")).json() == {
        "id": str(inbee),
        "name": "Inbee Park",
        "is_admin": False,
    }
