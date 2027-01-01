import uuid
from collections.abc import Callable
from copy import deepcopy
from typing import Any

import psycopg
from fastapi.testclient import TestClient


def make_first_admin(database_url: str, user_id: uuid.UUID) -> None:
    """The step in the README. The API cannot do it."""
    with psycopg.connect(database_url) as connection:
        connection.execute("update users set is_admin = true where id = %s", [user_id])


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


PARS = [4, 5, 3, 4, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5]
STROKE_INDEXES = [7, 3, 17, 1, 11, 9, 15, 5, 13, 8, 2, 18, 6, 12, 4, 16, 10, 14]
EXAMPLE_PARK: dict[str, Any] = {
    "name": "Example Park",
    "holes": [
        {"par": par, "stroke_index": index}
        for par, index in zip(PARS, STROKE_INDEXES, strict=True)
    ],
    "tees": [
        {
            "name": "Blue",
            "men": {"course_rating": 72.4, "slope_rating": 131},
            "women": None,
        },
        {
            "name": "White",
            "men": {"course_rating": 70, "slope_rating": 125},
            "women": {"course_rating": 75.6, "slope_rating": 137},
        },
    ],
}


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

    added = client.post("/courses", headers=admin, json=EXAMPLE_PARK)
    assert added.status_code == 201, added.text
    url = f"/courses/{added.json()['id']}"
    assert without_ids(added.json()) == EXAMPLE_PARK
    nine_holes = {
        "name": "another Course",
        "holes": [{"par": 3, "stroke_index": index} for index in range(9, 0, -1)],
        "tees": [{"name": "Red", "women": {"course_rating": 27.5, "slope_rating": 80}}],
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
            {"name": "", "men": {"course_rating": None, "slope_rating": 54}},
            {"name": "Red", "women": {"course_rating": 71.25, "slope_rating": 156}},
        ],
    ) == {
        "name": "Enter a name of up to 100 characters.",
        "holes.0.par": "Enter a par from 3 to 6.",
        "holes.0.stroke_index": "Enter a stroke index from 1 to 18.",
        "holes.1.par": "Enter a par from 3 to 6.",
        "holes.1.stroke_index": "Enter a stroke index from 1 to 18.",
        "tees.0.name": "Enter a name of up to 100 characters.",
        "tees.0.men.course_rating": "Enter a Course Rating such as 71.4.",
        "tees.0.men.slope_rating": "Enter a Slope Rating from 55 to 155.",
        "tees.1.women.course_rating": "Enter a Course Rating such as 71.4.",
        "tees.1.women.slope_rating": "Enter a Slope Rating from 55 to 155.",
    }
    assert problems(
        EXAMPLE_PARK,
        holes=[*holes[:6], holes[1], *holes[7:]],
        tees=[
            blue,
            white | {"name": " blue "},
            {"name": "Red"},
            {"name": "Gold", "men": {"course_rating": 35.2, "slope_rating": 113}},
        ],
    ) == {
        "holes.6.stroke_index": "3 is already used on hole 2.",
        "tees.1.name": "This name is already used by another Tee.",
        "tees.2": "Enter the ratings for men, women or both.",
        "tees.3.men.course_rating": "Enter a Course Rating from 45 to 90 for 18 holes.",
    }
    assert problems(EXAMPLE_PARK, holes=holes[:17], tees=[]) == {
        "holes": "A Course has 9 or 18 holes.",
        "tees": "Add at least one Tee.",
    }
    nine_from_long_course = problems(nine_holes, holes=holes[9:], tees=[blue])
    assert nine_from_long_course["holes.2.stroke_index"] == "Enter a stroke index from 1 to 9."
    assert nine_from_long_course["tees.0.men.course_rating"] == (
        "Enter a Course Rating from 20 to 45 for 9 holes."
    )

    # Every user can find and view them, but nobody who is not signed in.
    courses = client.get("/courses", headers=golfer).json()
    assert [(c["name"], c["hole_count"]) for c in courses] == [
        ("another Course", 9),
        ("Example Park", 18),
    ]
    assert client.get(url, headers=golfer).json() == added.json()
    assert client.get(f"/courses/{uuid.uuid4()}", headers=golfer).status_code == 404

    # An edit that swaps two stroke indexes, swaps the Tees' names, and replaces a rating.
    edit = deepcopy(added.json())
    blue, white = edit["tees"]
    first, second = edit["holes"][:2]
    first["stroke_index"], second["stroke_index"] = second["stroke_index"], first["stroke_index"]
    blue["name"], white["name"] = white["name"], blue["name"]
    blue["men"], blue["women"] = None, {"course_rating": 71.1, "slope_rating": 120}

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
        "tees": [white | {"men": {"course_rating": 35, "slope_rating": 113}, "women": None}]
        + [blue | {"id": None, "men": None, "women": {"course_rating": 36.2, "slope_rating": 113}}]
    }
    assert client.put(url, headers=admin, json=shorter).status_code == 200
    now = client.get(url, headers=golfer).json()
    assert without_ids(now) == without_ids(shorter)
    assert now["tees"][0]["id"] == white["id"]
    assert now["tees"][1]["id"] != blue["id"]
    assert len(client.get("/courses", headers=golfer).json()) == 2
