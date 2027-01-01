import uuid
from collections.abc import Callable
from copy import deepcopy
from typing import Any

import psycopg
from fastapi.testclient import TestClient
from httpx2 import Response

from conftest import EXAMPLE_PARK, add_course, make_first_admin


def test_who_can_appoint_admins(
    client: TestClient, database_url: str, sign_in: Callable[..., dict[str, str]]
) -> None:
    ids = {name: uuid.uuid4() for name in ["Ann Admin", "Ben Golfer", "Cat Golfer"]}
    ann, ben, cat = (sign_in(user_id, name) for name, user_id in ids.items())
    for golfer in (ann, ben, cat):
        assert client.get("/me", headers=golfer).json()["is_admin"] is False

    def appoint(name: str, by: dict[str, str]) -> int:
        return client.put(f"/users/{ids[name]}/admin", headers=by).status_code

    # Nobody can appoint the first Admin through the API.
    assert appoint("Ann Admin", by=ann) == 403
    make_first_admin(database_url, ids["Ann Admin"])

    assert client.get("/users", headers=ben).status_code == 403
    assert appoint("Ben Golfer", by=ben) == 403
    assert client.put(f"/users/{ids['Ben Golfer']}/admin").status_code == 401

    users = client.get("/users", headers=ann).json()
    assert {(u["name"], u["is_admin"]) for u in users if u["id"] in map(str, ids.values())} == {
        ("Ann Admin", True),
        ("Ben Golfer", False),
        ("Cat Golfer", False),
    }
    assert appoint("Ben Golfer", by=ann) == 204
    assert appoint("Ben Golfer", by=ann) == 204, "appointing twice does no harm"
    assert client.put(f"/users/{uuid.uuid4()}/admin", headers=ann).status_code == 404

    # An appointed Admin has the same rights as the first, and nobody else gained any.
    assert client.get("/me", headers=ben).json()["is_admin"] is True
    assert client.get("/users", headers=cat).status_code == 403
    assert appoint("Cat Golfer", by=ben) == 204


def without_ids(course: dict[str, Any]) -> dict[str, Any]:
    """The details of a Course as an Admin would enter them."""
    tees = [{k: v for k, v in tee.items() if k != "id"} for tee in course["tees"]]
    return {"name": course["name"], "holes": course["holes"], "tees": tees}


def test_who_can_see_and_edit_official_courses_and_what_is_rejected(
    client: TestClient, database_url: str, sign_in: Callable[..., dict[str, str]]
) -> None:
    admin_id = uuid.uuid4()
    admin, golfer = sign_in(admin_id, "Ann Admin"), sign_in(uuid.uuid4(), "Ben Golfer")
    client.get("/me", headers=admin)
    make_first_admin(database_url, admin_id)
    from_other_tests = [course["id"] for course in client.get("/courses", headers=admin).json()]

    def list_courses() -> list[dict[str, Any]]:
        courses = client.get("/courses", headers=golfer).json()
        return [course for course in courses if course["id"] not in from_other_tests]

    added = client.post("/courses", headers=admin, json=EXAMPLE_PARK)
    assert added.status_code == 201, added.text
    url = f"/courses/{added.json()['id']}"
    assert without_ids(added.json()) == EXAMPLE_PARK
    nine_holes = {
        "name": "another Course",
        "holes": [{"par": 3, "stroke_index": index} for index in range(9, 0, -1)],
        "tees": [{"name": "Red", "course_rating": 27.5, "slope_rating": 80}],
    }
    assert client.post("/courses", headers=admin, json=nine_holes).status_code == 201

    # Each problem is reported where it is, so the screen can show it beside the field.
    def problems(course: dict[str, Any], **changes: Any) -> dict[str, str]:
        response = client.post("/courses", headers=admin, json=deepcopy(course) | changes)
        assert response.status_code == 422, response.text
        return {
            ".".join(map(str, problem["loc"][1:])): problem["msg"]
            for problem in response.json()["detail"]
        }

    holes, (blue, white) = EXAMPLE_PARK["holes"], EXAMPLE_PARK["tees"]
    assert problems(
        EXAMPLE_PARK,
        name="  ",
        holes=[{"par": None, "stroke_index": 0}, {"par": 7, "stroke_index": 1.5}, *holes[2:]],
        tees=[
            {"name": "", "course_rating": None, "slope_rating": 54},
            {"name": "Red", "course_rating": 71.25, "slope_rating": 156},
        ],
    ) == {
        "name": "Enter a name of up to 100 characters.",
        "holes.0.par": "Enter a par from 3 to 6.",
        "holes.0.stroke_index": "Enter a stroke index from 1 to 18.",
        "holes.1.par": "Enter a par from 3 to 6.",
        "holes.1.stroke_index": "Enter a stroke index from 1 to 18.",
        "tees.0.name": "Enter a name of up to 100 characters.",
        "tees.0.course_rating": "Enter a Course Rating such as 71.4.",
        "tees.0.slope_rating": "Enter a Slope Rating from 55 to 155.",
        "tees.1.course_rating": "Enter a Course Rating such as 71.4.",
        "tees.1.slope_rating": "Enter a Slope Rating from 55 to 155.",
    }
    assert problems(
        EXAMPLE_PARK,
        holes=[*holes[:6], holes[1], *holes[7:]],
        tees=[
            blue,
            white | {"name": " blue "},
            {"name": "Gold", "course_rating": 35.2, "slope_rating": 113},
        ],
    ) == {
        "holes.6.stroke_index": "3 is already used on hole 2.",
        "tees.1.name": "This name is already used by another Tee.",
        "tees.2.course_rating": "Enter a Course Rating from 45 to 90 for 18 holes.",
    }
    assert problems(EXAMPLE_PARK, holes=holes[:17], tees=[]) == {
        "holes": "A Course has 9 or 18 holes.",
        "tees": "Add at least one Tee.",
    }
    nine_from_long_course = problems(nine_holes, holes=holes[9:], tees=[blue])
    assert nine_from_long_course["holes.2.stroke_index"] == "Enter a stroke index from 1 to 9."
    assert nine_from_long_course["tees.0.course_rating"] == (
        "Enter a Course Rating from 20 to 45 for 9 holes."
    )

    # Every user can find and view them, but nobody who is not signed in.
    assert [(c["name"], c["hole_count"]) for c in list_courses()] == [
        ("another Course", 9),
        ("Example Park", 18),
    ]
    assert client.get(url, headers=golfer).json() == added.json()
    assert client.get(f"/courses/{uuid.uuid4()}", headers=golfer).status_code == 404

    # An edit that swaps two stroke indexes, swaps the Tees' names, and changes a rating.
    edit = deepcopy(added.json())
    blue, white = edit["tees"]
    first, second = edit["holes"][:2]
    first["stroke_index"], second["stroke_index"] = second["stroke_index"], first["stroke_index"]
    blue["name"], white["name"] = white["name"], blue["name"]
    blue["course_rating"], blue["slope_rating"] = 71.1, 120

    for headers, status in [({}, 401), (golfer, 403)]:
        assert client.get("/courses", headers=headers).status_code == (401 if not headers else 200)
        assert client.post("/courses", headers=headers, json=EXAMPLE_PARK).status_code == status
        assert client.put(url, headers=headers, json=edit).status_code == status
    assert client.get(url, headers=golfer).json() == added.json()

    edited = client.put(url, headers=admin, json=edit)
    assert edited.status_code == 200, edited.text
    # The same version and the same Tees, so whatever refers to them still can.
    assert edited.json() == edit
    assert edited.json()["version"] == 1
    assert client.get(url, headers=golfer).json() == edit
    assert client.put(f"/courses/{uuid.uuid4()}", headers=admin, json=edit).status_code == 404

    # Going down to 9 holes, with one Tee removed and a new one that takes over its name.
    shorter = deepcopy(nine_holes) | {
        "tees": [
            white | {"course_rating": 35, "slope_rating": 113},
            blue | {"id": None, "course_rating": 36.2, "slope_rating": 113},
        ]
    }
    assert client.put(url, headers=admin, json=shorter).status_code == 200
    now = client.get(url, headers=golfer).json()
    assert without_ids(now) == without_ids(shorter)
    assert now["tees"][0]["id"] == white["id"]
    assert now["tees"][1]["id"] != blue["id"]
    assert len(list_courses()) == 2


def test_who_can_see_and_change_a_scorecard_and_what_a_played_course_keeps(
    client: TestClient,
    database_url: str,
    sign_in: Callable[..., dict[str, str]],
    admin: dict[str, str],
    example_park: dict[str, Any],
) -> None:
    other_id = uuid.uuid4()
    player, other = sign_in(uuid.uuid4(), "Pat Player"), sign_in(other_id, "Oli Other")
    white = example_park["tees"][1]

    def start(by: dict[str, str] = player, **changes: Any) -> Response:
        choices = {
            "course_id": example_park["id"],
            "tee_id": white["id"],
            "holes_played": "back_9",
            "played_on": "2027-01-02",
        }
        return client.post("/rounds", headers=by, json=choices | changes)

    started = start()
    assert started.status_code == 201, started.text
    round_ = started.json()
    assert round_["course_name"] == "Example Park"
    assert round_["played_on"] == "2027-01-02"
    assert round_["tee"] == white
    assert [(h["number"], h["par"], h["stroke_index"]) for h in round_["holes"]] == [
        (10, 4, 8),
        (11, 4, 2),
        (12, 3, 18),
        (13, 5, 6),
        (14, 4, 12),
        (15, 4, 4),
        (16, 3, 16),
        (17, 4, 10),
        (18, 5, 14),
    ]
    assert round_["scorecard"]["holes"] == []

    # Only the Player can see it, record on it, finish it or delete it. Not even an Admin can.
    url = f"/rounds/{round_['id']}"
    scorecard = f"/scorecards/{round_['scorecard']['id']}"
    hole = f"{scorecard}/holes/10"
    five = {"stroke_count": 5, "revision": 1}

    def check_others_are_refused() -> None:
        for headers, status in [({}, 401), (other, 404), (admin, 404)]:
            assert client.get(url, headers=headers).status_code == status
            assert client.put(hole, headers=headers, json=five).status_code == status
            assert client.put(f"{scorecard}/finished", headers=headers).status_code == status
            assert client.delete(scorecard, headers=headers).status_code == status

    check_others_are_refused()
    assert start(by={}).status_code == 401
    assert client.get("/rounds").status_code == 401
    assert client.get("/rounds", headers=other).json() == []
    assert client.get(url, headers=player).json() == round_
    assert client.put(hole, headers=player, json=five).status_code == 200
    (listed,) = client.get("/rounds", headers=player).json()
    assert listed == {
        "id": round_["id"],
        "course_name": "Example Park",
        "played_on": "2027-01-02",
        "hole_count": 9,
        "holes_completed": 1,
        "stroke_count": 5,
        "is_finished": False,
    }

    # It can be finished with holes missing, and the Player can still correct it afterwards.
    assert client.put(f"{scorecard}/finished", headers=player).status_code == 204
    assert client.put(f"{scorecard}/finished", headers=player).status_code == 204
    check_others_are_refused()
    on_green = {"club": "9i", "starting_position": "tee", "result": "green"}
    corrected = {
        "revision": 2,
        "strokes": [on_green | {"penalty_strokes": 0, "forward_drop": False}],
        "putting": {"first_putt_distance": "short", "putts": 2},
    }
    saved = client.put(hole, headers=player, json=corrected)
    assert saved.status_code == 200, saved.text
    assert client.get("/rounds", headers=player).json() == [
        listed | {"stroke_count": 3, "is_finished": True}
    ]
    assert client.get(url, headers=player).json()["scorecard"] == {
        "id": round_["scorecard"]["id"],
        "is_finished": True,
        "club_set": round_["scorecard"]["club_set"],
        "holes": [saved.json()],
    }

    # A Round needs a Course with that Tee and those holes.
    nine_holes = add_course(
        client,
        admin,
        name="Nine Oaks",
        holes=[{"par": 3, "stroke_index": index} for index in range(1, 10)],
        tees=[{"name": "Red", "course_rating": 27.5, "slope_rating": 80}],
    )
    on_nine_holes = {"course_id": nine_holes["id"], "tee_id": nine_holes["tees"][0]["id"]}
    assert start(course_id=str(uuid.uuid4())).status_code == 404
    assert start(course_id=nine_holes["id"]).status_code == 409, "the Tee is of another Course"
    assert start(**on_nine_holes, holes_played="back_9").status_code == 409
    short = start(**on_nine_holes, holes_played="all").json()
    assert [h["number"] for h in short["holes"]] == list(range(1, 10))
    full = start(holes_played="all").json()
    assert len(full["holes"]) == 18
    front = start(holes_played="front_9").json()
    assert [h["number"] for h in front["holes"]] == list(range(1, 10))

    # Correcting a played Course also corrects its Rounds, but cannot take away what they need.
    course_url = f"/courses/{example_park['id']}"
    edit = deepcopy(example_park)
    edit["holes"][9]["par"] = 5
    edit["tees"][1]["course_rating"] = 69.5
    assert client.put(course_url, headers=admin, json=edit).status_code == 200
    now = client.get(url, headers=player).json()
    assert (now["holes"][0]["par"], now["tee"]["course_rating"]) == (5, 69.5)
    assert now["scorecard"]["holes"] == [saved.json()]

    blue_only = edit | {"tees": edit["tees"][:1]}
    refused = client.put(course_url, headers=admin, json=blue_only)
    assert (refused.status_code, refused.json()["detail"]) == (
        409,
        "The White Tee has been played, so it cannot be removed.",
    )
    nine_only = edit | {
        "holes": nine_holes["holes"],
        "tees": [tee | {"course_rating": 35} for tee in edit["tees"]],
    }
    refused = client.put(course_url, headers=admin, json=nine_only)
    assert (refused.status_code, refused.json()["detail"]) == (
        409,
        "This Course has been played, so its number of holes cannot change.",
    )
    assert client.get(course_url, headers=player).json() == edit
    white_only = edit | {"tees": edit["tees"][1:]}
    assert client.put(course_url, headers=admin, json=white_only).status_code == 200

    # A Player who deletes their Scorecard leaves the others in the Round as they were.
    with psycopg.connect(database_url) as connection:
        # Nobody can join a Round through the API yet.
        connection.execute(
            "insert into scorecards (id, round_id, player_id, tee_id) values (%s, %s, %s, %s)",
            [others_scorecard := uuid.uuid4(), round_["id"], other_id, white["id"]],
        )
    others_hole = f"/scorecards/{others_scorecard}/holes/10"
    assert client.put(others_hole, headers=other, json=corrected).status_code == 200
    others_round = client.get(url, headers=other).json()
    assert client.delete(scorecard, headers=player).status_code == 204
    assert client.get(url, headers=player).status_code == 404
    assert client.delete(scorecard, headers=player).status_code == 404
    assert client.put(hole, headers=player, json=five).status_code == 404, "a late hole"
    assert client.get(url, headers=other).json() == others_round

    # Once every Scorecard on it is gone, the Course counts as not played.
    left = [round_["id"] for round_ in client.get("/rounds", headers=player).json()]
    assert set(left) == {full["id"], front["id"], short["id"]}
    for one in (full, front):
        deleted = client.delete(f"/scorecards/{one['scorecard']['id']}", headers=player)
        assert deleted.status_code == 204
    nine_white = nine_only | {"tees": nine_only["tees"][1:]}
    assert client.put(course_url, headers=admin, json=nine_white).status_code == 409
    assert client.delete(f"/scorecards/{others_scorecard}", headers=other).status_code == 204
    assert client.put(course_url, headers=admin, json=nine_white).status_code == 200


def test_whose_club_set_a_round_uses_and_what_changing_it_leaves_alone(
    client: TestClient, sign_in: Callable[..., dict[str, str]], example_park: dict[str, Any]
) -> None:
    player, other = sign_in(uuid.uuid4(), "Pat Player"), sign_in(uuid.uuid4(), "Oli Other")
    woods, irons = ["Driver", "3W", "5W", "4H"], ["5i", "6i", "7i", "8i", "9i"]
    standard = [*woods, *irons, "PW", "GW", "SW", "LW", "Putter"]

    def saved_set(of: dict[str, str] = player) -> Any:
        return client.get("/me/club-set", headers=of).json()

    def start(**changes: Any) -> Any:
        choices = {
            "course_id": example_park["id"],
            "tee_id": example_park["tees"][0]["id"],
            "holes_played": "all",
            "played_on": "2027-01-02",
        }
        response = client.post("/rounds", headers=player, json=choices | changes)
        assert response.status_code == 201, response.text
        return response.json()

    def club_set_of(round_: Any) -> Any:
        return client.get(f"/rounds/{round_['id']}", headers=player).json()["scorecard"]["club_set"]

    # A new user has the standard set until they save their own, which only changes theirs.
    assert saved_set() == standard
    assert client.get("/me/club-set").status_code == 401
    before = start()
    mine = ["Driver", "3W", "7W", "3i", "4i", *irons, "PW", "SW", "Putter"]
    in_any_order = [*reversed(mine), "3i"]
    saved = client.put("/me/club-set", headers=player, json=in_any_order)
    assert (saved.status_code, saved_set()) == (204, mine)
    assert saved_set(of=other) == standard

    # A Round begins with the saved set, or with one adjusted for it. Neither changes the other.
    usual = start()
    assert usual["scorecard"]["club_set"] == mine
    adjusted = start(club_set=["Putter", "7i", "2H"])
    assert adjusted["scorecard"]["club_set"] == club_set_of(adjusted) == ["2H", "7i", "Putter"]
    assert (saved_set(), club_set_of(before)) == (mine, standard)

    # It can still be adjusted later. Strokes keep a club that was removed, and can arrive late.
    scorecard = f"/scorecards/{usual['scorecard']['id']}"
    strokes = [
        {"club": club, "starting_position": start, "result": "rough"}
        | {"penalty_strokes": 0, "forward_drop": False}
        for club, start in [("3i", "tee"), ("7W", "rough")]
    ]

    def record(revision: int, count: int) -> Any:
        hole = {"revision": revision, "strokes": strokes[:count]}
        return client.put(f"{scorecard}/holes/1", headers=player, json=hole).json()["strokes"]

    def change(clubs: list[str], by: dict[str, str] = player) -> int:
        return client.put(f"{scorecard}/club-set", headers=by, json=clubs).status_code

    assert record(1, 1) == strokes[:1]
    assert change(["Driver", "Putter"], by=other) == 404
    assert change(["Driver", "Putter"], by={}) == 401
    assert club_set_of(usual) == mine
    assert change(["Putter", "Driver"]) == 204
    now = client.get(f"/rounds/{usual['id']}", headers=player).json()["scorecard"]
    assert now["club_set"] == ["Driver", "Putter"]
    assert now["holes"][0]["strokes"] == strokes[:1]
    assert record(2, 2) == strokes
    assert (saved_set(), club_set_of(adjusted)) == (mine, ["2H", "7i", "Putter"])

    # The rules of golf allow 14 clubs.
    for impossible in ([], [*standard, "3i"], ["Broom"]):
        assert change(impossible) == 422
        assert client.put("/me/club-set", headers=player, json=impossible).status_code == 422
    assert (saved_set(), club_set_of(usual)) == (mine, ["Driver", "Putter"])
