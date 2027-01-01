import uuid
from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient


def stroke(
    club: str, start: str, result: str, penalties: int = 0, forward_drop: bool = False
) -> dict[str, Any]:
    return {
        "club": club,
        "starting_position": start,
        "result": result,
        "penalty_strokes": penalties,
        "forward_drop": forward_drop,
    }


def test_holes_arriving_late_twice_or_out_of_order_do_no_harm(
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

    def put(number: int, hole: dict[str, Any]) -> Any:
        return client.put(
            f"/scorecards/{started['scorecard']['id']}/holes/{number}", headers=player, json=hole
        )

    def send(number: int, revision: int, **hole: Any) -> dict[str, Any]:
        """Send a hole, and return what the server has for it afterwards."""
        response = put(number, hole | {"revision": revision})
        assert response.status_code == 200, response.text
        saved: dict[str, Any] = response.json()
        assert saved["number"] == number
        return saved

    def send_count(number: int, stroke_count: int, revision: int) -> tuple[int, int]:
        saved = send(number, revision, stroke_count=stroke_count)
        return saved["stroke_count"], saved["revision"]

    assert send_count(2, 6, revision=1) == (6, 1)
    assert send_count(2, 6, revision=1) == (6, 1), "sent again, because the first answer was lost"
    assert send_count(1, 4, revision=1) == (4, 1), "holes can arrive in any order"

    # Two changes arrive the wrong way round, so the later one must win.
    assert send_count(2, 7, revision=3) == (7, 3)
    assert send_count(2, 5, revision=2) == (7, 3)
    assert send_count(2, 8, revision=3) == (7, 3), "a revision it already has is ignored"
    assert send_count(2, 5, revision=4) == (5, 4)

    # Hole 3 is sent after every Stroke. An older copy arriving late takes nothing away.
    strokes = [
        stroke("Driver", "tee", "ob", 1),
        stroke("Driver", "tee", "ob", 2, forward_drop=True),
        stroke("5i", "fairway", "hazard", 1),
        stroke("SW", "rough", "green", 1),
    ]
    assert send(3, 2, strokes=strokes[:2])["stroke_count"] == 5
    assert send(3, 1, strokes=strokes[:1])["strokes"] == strokes[:2]
    unfinished = send(3, 4, strokes=strokes)
    assert (unfinished["stroke_count"], unfinished["is_complete"]) == (9, False)

    def listed() -> tuple[int, int]:
        (round_,) = client.get("/rounds", headers=player).json()
        return round_["holes_completed"], round_["stroke_count"]

    assert listed() == (2, 9), "a hole still being played is not in the total"

    three_putts = {"first_putt_distance": "long", "putts": 3}
    finished = {
        "number": 3,
        "revision": 5,
        "stroke_count": 12,
        "strokes": strokes,
        "putting": three_putts,
        "is_complete": True,
    }
    assert send(3, 5, strokes=strokes, putting=three_putts) == finished
    assert listed() == (3, 21)

    # Hole 4 is holed from off the green. Hole 5 is undone again, and hole 6 is only counted.
    holed = [stroke("9i", "tee", "edge"), stroke("Putter", "edge", "holed")]
    assert send(4, 1, strokes=holed)["is_complete"] is True
    send(5, 1, strokes=holed)
    assert send(5, 2)["is_complete"] is False
    send(6, 1, strokes=holed)
    assert send(6, 2, stroke_count=7)["strokes"] == []

    resumed = client.get(f"/rounds/{started['id']}", headers=player).json()["scorecard"]["holes"]
    assert resumed[2] == finished
    assert [
        (h["number"], h["revision"], h["stroke_count"], len(h["strokes"]), h["is_complete"])
        for h in resumed
    ] == [
        (1, 1, 4, 0, True),
        (2, 4, 5, 0, True),
        (3, 5, 12, 4, True),
        (4, 1, 2, 2, True),
        (5, 2, 0, 0, False),
        (6, 2, 7, 0, True),
    ]
    assert listed() == (5, 30)

    # Two phones record hole 7 and the first loses signal. Each says which revision it built on,
    # so several changes made offline cannot replace what the other phone saved meanwhile.
    here, there = strokes[:1], holed
    assert send(7, 1, strokes=there, based_on=0)["strokes"] == there
    refused = send(7, 3, strokes=here, based_on=0)
    assert (refused["strokes"], refused["revision"]) == (there, 1), "the saved hole stays"
    assert send(7, 2, strokes=here, based_on=1)["strokes"] == here, "chosen after seeing it"
    assert send(7, 2, strokes=here, based_on=1)["strokes"] == here, "sent again"
    # Nobody else touched hole 8. Several offline changes arrive as one, and a lost one later.
    assert send(8, 4, stroke_count=5, based_on=0)["revision"] == 4
    assert send(8, 3, stroke_count=6, based_on=0)["stroke_count"] == 5
    assert listed() == (6, 35)

    # A hole that is not being played cannot slip into the total.
    for number in (0, 10):
        assert put(number, {"stroke_count": 4, "revision": 1}).status_code == 404
    # Nor can one that could not have happened, as it would spoil the statistics.
    on_green = stroke("7i", "tee", "green")
    impossible_holes: list[dict[str, Any]] = [
        {"stroke_count": 0},
        {"stroke_count": 31},
        {"stroke_count": 1, "strokes": [on_green]},
        {"putting": three_putts},
        {"strokes": [stroke("7i", "tee", "rough")], "putting": three_putts},
        {"strokes": [on_green], "putting": {"first_putt_distance": "long", "putts": 0}},
        {"strokes": [stroke("7i", "fairway", "green")]},
        {"strokes": [stroke("7i", "tee", "holed"), stroke("7i", "rough", "green")]},
        {"strokes": [on_green, stroke("PW", "rough", "green")]},
        {"strokes": [stroke("7i", "tee", "ob")]},
        {"strokes": [stroke("7i", "tee", "ob", 1, forward_drop=True)]},
        {"strokes": [stroke("7i", "tee", "rough", 2, forward_drop=True)]},
        {"strokes": [stroke("Broom", "tee", "rough")]},
    ]
    for impossible in impossible_holes:
        assert put(9, impossible | {"revision": 1}).status_code == 422, impossible
    assert listed() == (6, 35)
