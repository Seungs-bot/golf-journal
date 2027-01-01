import json
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
import uvicorn
from fastapi.testclient import TestClient
from playwright.sync_api import APIResponse, Page, Request, Route, expect, sync_playwright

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


def sign_in_on(page: Page, supabase: SupabaseAuth, user_id: uuid.UUID, *, ago: int = 0) -> None:
    """Give the phone a login from some seconds ago, as if it came back from Google."""
    claims = supabase.claims(user_id, "Pat Player")
    session = {
        "access_token": supabase.sign(claims),
        "refresh_token": "unused",
        "token_type": "bearer",
        "expires_in": 3600,
        "expires_at": claims["exp"] - ago,
        "user": {"id": str(user_id), "aud": "authenticated", "app_metadata": {}},
    }
    # Where supabase-js keeps the session, named after the first part of its address.
    page.evaluate(
        "session => localStorage.setItem('sb-127-auth-token', session)", json.dumps(session)
    )


PAT = uuid.uuid4()


@pytest.fixture
def signed_in_page(supabase: SupabaseAuth, app_url: str) -> Iterator[Page]:
    """A small phone on which Pat Player has signed in with Google."""
    with sync_playwright() as playwright:
        # The Chrome already on the computer, so there is no browser to download.
        browser = playwright.chromium.launch(channel="chrome")
        phone = browser.new_context(
            base_url=app_url, viewport={"width": 360, "height": 600}, has_touch=True
        )
        page = phone.new_page()
        page.set_default_timeout(10_000)
        page.goto("/")
        sign_in_on(page, supabase, PAT)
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
    signed_in_page: Page,
    client: TestClient,
    admin: dict[str, str],
    supabase: SupabaseAuth,
    sign_in: Callable[..., dict[str, str]],
) -> None:
    # Named apart from the Courses of other tests, which share the database.
    course = add_course(client, admin, name="Browser Links")
    page = signed_in_page
    saves = Saves(page)
    browser_links = page.get_by_role("button", name=re.compile("Browser Links"))

    def tap(*names: str) -> None:
        for name in names:
            page.get_by_role("button", name=name, exact=True).tap()

    def expect_hole(title: str, strokes: str, detail: str | None = None) -> None:
        expect(page.get_by_role("heading", level=1)).to_have_text(title)
        count = f"{strokes} {'stroke' if strokes == '1' else 'strokes'}"
        expect(page.get_by_text(count, exact=True)).to_be_visible()
        if detail:
            expect(page.get_by_role("button", name=detail, exact=True)).to_be_visible()

    def saved_scorecard() -> dict[str, Any]:
        """Pat's only Scorecard, as the server has it."""
        headers = sign_in(PAT, "Pat Player")
        (listed,) = client.get("/rounds", headers=headers).json()
        scorecard: dict[str, Any] = client.get(f"/rounds/{listed['id']}", headers=headers).json()[
            "scorecard"
        ]
        return scorecard

    def offered_clubs() -> str:
        keys = page.get_by_role("region", name="Club", exact=True).get_by_role("button")
        return " ".join(keys.all_inner_texts())

    page.goto("/")
    # From here on the app opens without signal.
    ready = "navigator.serviceWorker.ready.then(() => true)"
    too_late = "new Promise(resolve => setTimeout(resolve, 10_000, false))"
    assert page.evaluate(f"Promise.race([{ready}, {too_late}])"), "the app is not on the phone"

    # Pat carries a 3i instead of the standard LW. The rules of golf do not allow both.
    tap("My Club Set", "3i")
    expect(page.get_by_text("1 too many. The rules of golf allow 14.")).to_be_visible()
    expect(page.get_by_role("button", name="Save")).to_be_disabled()
    tap("LW", "Save")

    def start_round(*changed_clubs: str) -> None:
        tap("Start a Round")
        browser_links.tap()
        page.get_by_label("Holes").select_option("Front 9")
        page.get_by_label(re.compile("^Tee")).select_option(course["tees"][1]["id"])
        if changed_clubs:
            tap("Change clubs", *changed_clubs)
        tap("Start")

    # Today the 7W replaces the GW.
    start_round("GW", "7W")

    # Two taps for each Stroke, and two for all the putts.
    # Only the clubs Pat has today are offered, and the likely ones come first.
    expect_hole("Hole 1, par 4", "–", "Ball on: Tee")
    assert offered_clubs() == "Driver 3W 5W 7W 4H 3i 5i 6i 7i 8i 9i PW SW Putter"
    tap("Driver", "Fairway")
    expect_hole("Hole 1, par 4", "1", "Ball on: Fairway")
    assert offered_clubs() == "3i 5i 6i 7i 8i 9i PW SW 4H 3W 5W 7W Putter Driver"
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
    assert offered_clubs().startswith("3i 5i 6i 7i 8i 9i PW"), "no driver on a par 3"
    tap("8i", "OB / lost", "Forward drop: +2")
    expect_hole("Hole 3, par 3", "3", "Ball on: Fairway")
    tap("SW", "Edge of green")
    expect_hole("Hole 3, par 3", "4", "Ball on: Edge of green")
    assert offered_clubs().startswith("Putter SW PW 9i 8i")
    tap("Putter", "Holed")
    expect_hole("Hole 4, par 4", "–")
    tap("+1 penalty, hole 3", "Undo, hole 3")
    expect_hole("Hole 3, par 3", "5")
    tap("Undo")
    expect_hole("Hole 3, par 3", "4", "Ball on: Edge of green")
    tap("Putter", "Holed")

    # A Count-only Hole.
    expect_hole("Hole 4, par 4", "–")
    tap("Count only", "7")

    # Signal is lost mid-hole, and the app is closed and opened again. By then the login needs
    # renewing, which also needs signal. Pat plays on.
    expect_hole("Hole 5, par 4", "–")
    saves.wait()
    page.context.set_offline(True)
    tap("Driver", "Rough")
    sign_in_on(page, supabase, PAT, ago=7200)
    page.reload()
    expect_hole("Hole 5, par 4", "1", "Ball on: Rough")
    # The app is open twice, and what was recorded in the other one is not overwritten.
    other = page.context.new_page()
    other.goto(page.url)
    for name in ("6i", "Bunker"):
        other.get_by_role("button", name=name, exact=True).click()
    expect(other.get_by_role("button", name="Ball on: Bunker")).to_be_visible()
    other.close()
    # What the phone says when the golfer comes back to this one.
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect_hole("Hole 5, par 4", "2", "Ball on: Bunker")
    tap("Scorecard")
    expect(page.get_by_text("1 hole is not synced yet")).to_be_visible()
    expect(page.get_by_role("button", name=re.compile("not synced yet"))).to_have_accessible_name(
        "Continue hole 5, 2 so far, not synced yet"
    )
    tap("Back")
    expect(browser_links).to_contain_text("4 of 9 holes, 25 strokes, 1 hole not synced yet")
    tap("Start a Round")
    expect(page.get_by_role("alert")).to_contain_text("Starting a Round needs signal.")
    tap("Back")

    # Signal returns, but the login has ended. Nothing is lost, and it all syncs after signing in.
    page.route(
        "**/auth/v1/token*",
        lambda route: route.fulfill(
            status=400,
            headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*"},
            json={
                "code": 400,
                "error_code": "refresh_token_not_found",
                "msg": "Invalid Refresh Token: Refresh Token Not Found",
            },
        ),
    )
    page.context.set_offline(False)
    # supabase-js waits longer after each failed try, so this can take a while.
    sign_in_button = page.get_by_role("button", name="Sign in with Google")
    expect(sign_in_button).to_be_visible(timeout=30_000)
    expect(page.get_by_text("not synced yet")).to_be_visible()
    assert len(saved_scorecard()["holes"]) == 4
    page.unroute("**/auth/v1/token*")
    sign_in_on(page, supabase, PAT)
    page.reload()
    expect(browser_links).to_contain_text("4 of 9 holes, 25 strokes")
    expect(browser_links).not_to_contain_text("not synced yet")
    assert len(saved_scorecard()["holes"][4]["strokes"]) == 2
    browser_links.tap()
    tap("Continue hole 5")

    # A half-played hole survives closing the app, and an earlier Stroke can be corrected.
    saves.wait()
    page.reload()
    expect_hole("Hole 5, par 4", "2", "Ball on: Bunker")
    assert offered_clubs().startswith("SW PW 9i 8i")
    tap("Driver › Rough", "3W", "Fairway")
    tap("SW", "Green", "+1 penalty", "Long over 8m", "4+", "5")

    # Without signal Pat changes hole 6 several times, and the other phone saves it meanwhile.
    # That one stays and Pat is told. What was recorded here can be brought back.
    # Pat also loses the 5i, and replaces it with a borrowed 4i.
    expect_hole("Hole 6, par 4", "–")
    saves.wait()
    page.context.set_offline(True)
    tap("Driver", "Rough", "5i", "Bunker", "Scorecard", "Change clubs", "5i", "4i", "Save")
    expect(page.get_by_role("button", name="Change clubs")).to_be_visible()
    page.reload()
    tap("Record hole 7")
    assert offered_clubs().startswith("3i 4i 6i 7i 8i 9i PW"), "another par 3"
    headers = sign_in(PAT, "Pat Player")
    scorecard_url = f"/scorecards/{saved_scorecard()['id']}"
    elsewhere = {"stroke_count": 5, "revision": 1, "based_on": 0}
    client.put(f"{scorecard_url}/holes/6", headers=headers, json=elsewhere)
    page.context.set_offline(False)
    told = "Hole 6 changed elsewhere: 5 strokes. Yours: 2."
    expect(page.get_by_role("alert")).to_contain_text(told)
    page.reload()
    expect(page.get_by_role("alert")).to_contain_text(told)
    tap("Use mine")
    expect(page.get_by_role("alert")).to_be_hidden()
    expect_hole("Hole 7, par 3", "–")
    tap("Scorecard", "Continue hole 6, 2 so far")
    expect_hole("Hole 6, par 4", "2", "Ball on: Bunker")
    # The Stroke with the lost 5i stays, and can still be corrected.
    assert "5i" not in offered_clubs()
    tap("5i › Bunker", "6i", "5i")
    expect(page.get_by_role("button", name="5i", exact=True)).to_have_attribute(
        "aria-pressed", "true"
    )
    tap("Done", "Count only", "5")

    expect_hole("Hole 7, par 3", "–")
    saves.wait()
    tap("Scorecard")
    for _ in range(2):  # as it was on the phone, then as it was saved
        # 4, 9, 5, 7, 9 and 5 strokes, against a par of 24
        total = "39 strokes, 15 over par after 6 holes"
        expect(page.get_by_role("heading", name=total)).to_be_visible()
        page.reload()
    tap("Back")
    expect(browser_links).to_contain_text("6 of 9 holes, 39 strokes")

    # Changes for this Round did not change what the next one begins with.
    usual = "Driver 3W 5W 4H 3i 5i 6i 7i 8i 9i PW GW SW Putter"
    assert " ".join(client.get("/me/club-set", headers=headers).json()) == usual
    today = "Driver 3W 5W 7W 4H 3i 4i 6i 7i 8i 9i PW SW Putter"
    assert " ".join(saved_scorecard()["club_set"]) == today

    # What the statistics will be worked out from.
    holes = saved_scorecard()["holes"]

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

    # Rain stops play, so Pat finishes with holes missing. There is no signal, so it completes
    # once the last change has synced. It moves into the history.
    expect(page.get_by_text("History:")).to_be_hidden()
    page.context.set_offline(True)
    browser_links.tap()
    tap("Change hole 4, 7 recorded", "8", "Undo, hole 4", "7", "Scorecard", "Finish")
    expect(page.get_by_role("heading", level=1)).to_have_text("Finish Scorecard")
    expect(page.get_by_text("3 holes are missing: 7, 8 and 9.")).to_be_visible()
    expect(page.get_by_role("button", name=re.compile("^Record hole"))).to_have_count(3)
    tap("Finish with holes missing")
    page.reload()
    expect(page.get_by_text("Finished with 3 holes missing")).to_be_visible()
    expect(page.get_by_text("1 hole is not synced yet")).to_be_visible()
    assert saved_scorecard()["is_finished"] is False
    page.context.set_offline(False)
    expect(page.get_by_text("not synced yet")).to_have_count(0)
    assert saved_scorecard()["is_finished"] is True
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
    on_their_way: list[Route] = []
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

    # A hole that the server refuses says so until it is corrected.
    start_round()
    expect_hole("Hole 1, par 4", "–")
    assert offered_clubs() == usual

    # The answer about the Round comes late, from before the clubs were changed. The change stays.
    changes: list[Route] = []
    answers: list[tuple[Route, APIResponse]] = []
    page.route("**/club-set", changes.append)
    tap("Scorecard", "Change clubs", "GW", "LW", "Save")
    expect(page.get_by_text("Your change of clubs is not synced yet.")).to_be_visible()
    tap("Back")
    page.route("**/rounds/*", lambda route: answers.append((route, route.fetch())))
    browser_links.tap()
    deadline = time.monotonic() + 10
    while not answers:
        assert time.monotonic() < deadline, "the Round was not asked for"
        page.wait_for_timeout(50)
    changes.pop().continue_()
    expect(page.get_by_text("not synced yet")).to_have_count(0)
    late, answer = answers.pop()
    late.fulfill(response=answer)
    page.unroute("**/rounds/*")
    page.unroute("**/club-set")
    page.wait_for_timeout(200)
    page.get_by_role("button", name="Record hole 1").first.tap()
    expect_hole("Hole 1, par 4", "–")
    assert offered_clubs() == usual.replace("GW SW", "SW LW")
    tap("Driver", "Rough", *["+1 penalty"] * 21)
    expect(page.get_by_role("alert")).to_contain_text("Hole 1 cannot be saved like this.")
    tap("Undo")
    expect(page.get_by_role("alert")).to_be_hidden()

    # A Scorecard deleted on the other phone takes what this one had not sent with it.
    page.context.set_offline(True)
    tap("5i", "Fairway")
    url = f"/scorecards/{saved_scorecard()['id']}"
    assert client.delete(url, headers=headers).status_code == 204
    page.context.set_offline(False)
    deleted = "Your Scorecard at Browser Links was deleted on another phone."
    expect(page.get_by_role("alert")).to_contain_text(deleted)
    page.reload()
    expect(page.get_by_text("More:")).to_be_hidden()
    expect(browser_links).to_have_count(0)

    # Chrome agrees that the app can be installed, except that this window is a private one.
    # Last, because asking stops the browser from pretending to be offline after a reload.
    install = page.context.new_cdp_session(page).send("Page.getInstallabilityErrors")
    assert {e["errorId"] for e in install["installabilityErrors"]} <= {"in-incognito"}
