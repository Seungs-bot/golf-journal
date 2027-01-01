import json
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
import uvicorn
from fastapi.testclient import TestClient
from playwright.sync_api import Page, Request, Route, expect, sync_playwright

from alembic.config import Config
from conftest import SupabaseAuth, add_course, free_port
from golf_journal.app import create_app
from golf_journal.settings import Settings

FRONTEND = Path(__file__).parents[2] / "frontend"


@pytest.fixture
def app_url(
    settings: Settings, migrations: Config, tmp_path_factory: pytest.TempPathFactory
) -> Iterator[str]:
    """The built frontend, served with a backend of its own."""
    api_port, app_port = free_port(), free_port()
    url = f"http://127.0.0.1:{app_port}"
    api = create_app(settings.model_copy(update={"frontend_origin": url}))
    server = uvicorn.Server(uvicorn.Config(api, port=api_port, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    node, vite = shutil.which("node"), FRONTEND / "node_modules" / "vite" / "bin" / "vite.js"
    if node is None or not vite.exists():
        pytest.exit("The browser test needs Node.js, and `npm install` in frontend/.")
    built = str(tmp_path_factory.mktemp("frontend"))
    subprocess.run(
        [node, vite, "build", "--outDir", built, "--emptyOutDir", "--logLevel", "error"],
        cwd=FRONTEND,
        check=True,
        # These win over the developer's own `frontend/.env`.
        env=os.environ
        | {
            "VITE_API_URL": f"http://127.0.0.1:{api_port}",
            "VITE_SUPABASE_URL": settings.supabase_url,
            "VITE_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test",
        },
    )
    address = ["--host", "127.0.0.1", "--port", str(app_port), "--strictPort"]
    preview = subprocess.Popen(
        [node, vite, "preview", "--outDir", built, *address],
        cwd=FRONTEND,
        stdout=subprocess.DEVNULL,
    )
    try:
        yield url
    finally:
        preview.terminate()
        preview.wait()
        server.should_exit = True
        thread.join()


@pytest.fixture
def signed_in_page(supabase: SupabaseAuth, app_url: str) -> Iterator[Page]:
    """A small phone on which Pat Player has signed in with Google."""
    user_id = uuid.uuid4()
    claims = supabase.claims(user_id, "Pat Player")
    session = {
        "access_token": supabase.sign(claims),
        "refresh_token": "unused",
        "token_type": "bearer",
        "expires_in": 3600,
        "expires_at": claims["exp"],
        "user": {"id": str(user_id), "aud": "authenticated", "app_metadata": {}},
    }
    with sync_playwright() as playwright:
        # The Chrome already on the computer, so there is no browser to download.
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page(
            base_url=app_url, viewport={"width": 360, "height": 600}, has_touch=True
        )
        page.set_default_timeout(10_000)
        # Where supabase-js keeps the session, named after the first part of its address.
        page.add_init_script(
            f"localStorage.setItem('sb-127-auth-token', {json.dumps(json.dumps(session))})"
        )
        yield page
        browser.close()


class Saves:
    """Follows the holes being sent, which happens while the golfer plays on."""

    def __init__(self, page: Page) -> None:
        self.page = page
        self.waiting: set[Request] = set()
        page.on("request", lambda r: self.waiting.add(r) if r.method == "PUT" else None)
        page.on("requestfinished", self.waiting.discard)
        page.on("requestfailed", self.waiting.discard)

    def wait(self) -> None:
        deadline = time.monotonic() + 10
        self.page.wait_for_timeout(100)
        while self.waiting:
            assert time.monotonic() < deadline, "a hole is still being saved"
            self.page.wait_for_timeout(50)


def test_playing_a_round(
    signed_in_page: Page, client: TestClient, admin: dict[str, str]
) -> None:
    # Named apart from the Courses of other tests, which share the database.
    course = add_course(client, admin, name="Browser Links")
    page = signed_in_page
    saves = Saves(page)
    sent_with: dict[str, str] = {}
    page.on("request", lambda r: sent_with.update(r.headers) if "/rounds" in r.url else None)

    def tap(*names: str) -> None:
        for name in names:
            page.get_by_role("button", name=name, exact=True).tap()

    def expect_hole(title: str, strokes: str, detail: str | None = None) -> None:
        expect(page.get_by_role("heading", level=1)).to_have_text(title)
        count = f"{strokes} {'stroke' if strokes == '1' else 'strokes'}"
        expect(page.get_by_text(count, exact=True)).to_be_visible()
        if detail:
            expect(page.get_by_role("button", name=detail, exact=True)).to_be_visible()

    page.goto("/")
    tap("Start a Round")
    page.get_by_role("button", name=re.compile("Browser Links")).tap()
    page.get_by_label("Holes").select_option("Front 9")
    page.get_by_label(re.compile("^Tee")).select_option(course["tees"][1]["id"])
    tap("Start")

    # Two taps for each Stroke, and two for all the putts.
    expect_hole("Hole 1, par 4", "–", "Ball on: Tee")
    tap("Driver", "Fairway")
    expect_hole("Hole 1, par 4", "1", "Ball on: Fairway")
    tap("7i", "Green", "Medium 2-8m", "2")

    # OB is replayed from the same place. The ball is dropped after a hazard. Then a 3-putt.
    expect_hole("Hole 2, par 5", "–", "Ball on: Tee")
    tap("Driver", "OB / lost")
    expect_hole("Hole 2, par 5", "2", "Ball on: Tee")
    tap("Driver", "Fairway", "5W", "Hazard")
    expect_hole("Hole 2, par 5", "5")
    tap("Rough")
    expect_hole("Hole 2, par 5", "5", "Ball on: Rough")
    tap("PW", "Green", "Long over 8m", "3")

    # The forward drop, then holed from off the green. A penalty can still be added, and undone.
    expect_hole("Hole 3, par 3", "–")
    tap("8i", "OB / lost", "Forward drop: +2")
    expect_hole("Hole 3, par 3", "3", "Ball on: Fairway")
    tap("SW", "Edge of green", "Putter", "Holed")
    expect_hole("Hole 4, par 4", "–")
    tap("+1 penalty, hole 3", "Undo, hole 3")
    expect_hole("Hole 3, par 3", "5")
    tap("Undo")
    expect_hole("Hole 3, par 3", "4", "Ball on: Edge of green")
    tap("Putter", "Holed")

    # A Count-only Hole.
    expect_hole("Hole 4, par 4", "–")
    tap("Count only", "7")

    # Signal is lost for a while. The golfer plays on, and the next tap sends what is missing.
    expect_hole("Hole 5, par 4", "–")
    saves.wait()
    page.context.set_offline(True)
    tap("Driver", "Rough")
    expect(page.get_by_role("alert")).to_contain_text("Hole 5 is not saved.")
    page.context.set_offline(False)
    tap("6i", "Bunker")
    expect(page.get_by_role("alert")).to_be_hidden()

    # A half-played hole survives closing the app, and an earlier Stroke can be corrected.
    saves.wait()
    page.reload()
    expect_hole("Hole 5, par 4", "2", "Ball on: Bunker")
    tap("Driver › Rough", "3W", "Fairway")
    tap("SW", "Green", "+1 penalty", "Long over 8m", "4+", "5")

    # Pat's other phone saves hole 6 first. Its version stays, even if more is tapped meanwhile.
    expect_hole("Hole 6, par 4", "–")
    saves.wait()
    headers = {"Authorization": sent_with["authorization"]}
    (listed,) = client.get("/rounds", headers=headers).json()
    round_url = f"/rounds/{listed['id']}"
    scorecard_id = client.get(round_url, headers=headers).json()["scorecard"]["id"]
    client.put(
        f"/scorecards/{scorecard_id}/holes/6",
        headers=headers,
        json={"stroke_count": 5, "revision": 1},
    )
    on_their_way: list[Route] = []
    page.route("**/holes/6", on_their_way.append)
    tap("Driver", "Rough", "5i", "Bunker")
    expect_hole("Hole 6, par 4", "2")
    for route in on_their_way:
        route.continue_()
    page.unroute("**/holes/6")
    expect(page.get_by_role("alert")).to_contain_text("Hole 6 was already changed elsewhere")
    expect_hole("Hole 6, par 4", "5")
    tap("OK")
    expect(page.get_by_role("alert")).to_be_hidden()

    saves.wait()
    tap("Scorecard")
    for _ in range(2):  # as it was on the phone, then as it was saved
        # 4, 9, 5, 7, 9 and 5 strokes, against a par of 24
        total = "39 strokes, 15 over par after 6 holes"
        expect(page.get_by_role("heading", name=total)).to_be_visible()
        page.reload()
    tap("Back")
    expect(page.get_by_role("button", name=re.compile("Browser Links"))).to_contain_text(
        "6 of 9 holes, 39 strokes"
    )

    # What the statistics will be worked out from.
    holes = client.get(round_url, headers=headers).json()["scorecard"]["holes"]

    def described(number: int) -> list[str]:
        return [
            f"{s['club']}: {s['starting_position']} to {s['result']} +{s['penalty_strokes']}"
            for s in holes[number - 1]["strokes"]
        ]

    assert described(2) == [
        "Driver: tee to ob +1",
        "Driver: tee to fairway +0",
        "5W: fairway to hazard +1",
        "PW: rough to green +0",
    ]
    assert described(3) == [
        "8i: tee to ob +2",
        "SW: fairway to edge +0",
        "Putter: edge to holed +0",
    ]
    assert described(5) == [
        "3W: tee to fairway +0",
        "6i: fairway to bunker +0",
        "SW: bunker to green +1",
    ]
    assert holes[4]["putting"] == {"first_putt_distance": "long", "putts": 5}

    # Rain stops play, so Pat finishes with holes missing. It moves into the history.
    browser_links = page.get_by_role("button", name=re.compile("Browser Links"))
    expect(page.get_by_text("History:")).to_be_hidden()
    browser_links.tap()
    # A hole is still on its way, so finishing waits for it.
    page.route("**/holes/4", on_their_way.append)
    tap("Change hole 4, 7 recorded", "7", "Scorecard", "Finish")
    expect(page.get_by_role("heading", level=1)).to_have_text("Finish Scorecard")
    expect(page.get_by_role("button", name="Saving…")).to_be_disabled()
    on_their_way.pop().continue_()
    page.unroute("**/holes/4")
    expect(page.get_by_text("3 holes are missing: 7, 8 and 9.")).to_be_visible()
    expect(page.get_by_role("button", name=re.compile("^Record hole"))).to_have_count(3)
    tap("Finish with holes missing")
    expect(page.get_by_text("Finished with 3 holes missing")).to_be_visible()
    tap("Back")
    expect(page.get_by_text("History:")).to_be_visible()
    expect(page.get_by_text("Still open:")).to_be_hidden()
    expect(browser_links).to_contain_text("39 strokes, 3 holes missing")

    # A mistake is corrected later, which leads back to the Scorecard and not to a missing hole.
    browser_links.tap()
    tap("Change hole 4, 7 recorded", "6")
    corrected = "38 strokes, 14 over par after 6 holes"
    expect(page.get_by_role("heading", name=corrected)).to_be_visible()
    saves.wait()
    page.reload()
    expect(page.get_by_role("heading", name=corrected)).to_be_visible()

    # Deleting asks first.
    tap("Delete Scorecard", "Cancel")
    expect(page.get_by_role("heading", name=corrected)).to_be_visible()
    assert len(client.get("/rounds", headers=headers).json()) == 1
    page.route("**/scorecards/*", on_their_way.append)
    tap("Delete Scorecard", "Delete for good")
    # It is too late to cancel.
    expect(page.get_by_role("button", name="Cancel")).to_be_disabled()
    on_their_way.pop().continue_()
    page.unroute("**/scorecards/*")
    expect(page.get_by_role("button", name="Start a Round")).to_be_visible()
    page.go_back()
    expect(page.get_by_role("button", name="Start a Round")).to_be_visible()
    expect(browser_links).to_have_count(0)
    assert client.get("/rounds", headers=headers).json() == []
