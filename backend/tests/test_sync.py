import uuid
from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient


def test_holes_arriving_twice_or_out_of_order_do_no_harm(
    client: TestClient, sign_in: Callable[..., dict[str, str]], example_park: dict[str, Any]
) -> None:
    player = sign_in(uuid.uuid4(), "Pat Player")
    started = client.post(
        "/rounds",
        headers=player,
        json={
            "course_id": example_park["id"],
            "tee_id": example_park["tees"][0]["id"],
            "holes_played": "front_9",
            "played_on": "2027-01-02",
        },
    ).json()

    def send(number: int, stroke_count: int, revision: int) -> tuple[int, int]:
        """Send a hole, and return what the server has for it afterwards."""
        response = client.put(
            f"/scorecards/{started['scorecard']['id']}/holes/{number}",
            headers=player,
            json={"stroke_count": stroke_count, "revision": revision},
        )
        assert response.status_code == 200, response.text
        saved = response.json()
        assert saved["number"] == number
        return saved["stroke_count"], saved["revision"]

    assert send(2, 6, revision=1) == (6, 1)
    assert send(2, 6, revision=1) == (6, 1), "sent again, because the first answer was lost"
    assert send(1, 4, revision=1) == (4, 1), "holes can arrive in any order"

    # Two changes arrive the wrong way round, so the later one must win.
    assert send(2, 7, revision=3) == (7, 3)
    assert send(2, 5, revision=2) == (7, 3)
    assert send(2, 8, revision=3) == (7, 3), "a revision it already has is ignored"
    assert send(2, 5, revision=4) == (5, 4)

    resumed = client.get(f"/rounds/{started['id']}", headers=player).json()
    assert resumed["scorecard"]["holes"] == [
        {"number": 1, "stroke_count": 4, "revision": 1},
        {"number": 2, "stroke_count": 5, "revision": 4},
    ]

    # A hole that is not being played cannot slip into the total.
    for number, stroke_count, status in [(10, 4, 404), (0, 4, 404), (3, 0, 422), (3, 31, 422)]:
        response = client.put(
            f"/scorecards/{started['scorecard']['id']}/holes/{number}",
            headers=player,
            json={"stroke_count": stroke_count, "revision": 1},
        )
        assert response.status_code == status
    (listed,) = client.get("/rounds", headers=player).json()
    assert (listed["holes_recorded"], listed["stroke_count"]) == (2, 9)
