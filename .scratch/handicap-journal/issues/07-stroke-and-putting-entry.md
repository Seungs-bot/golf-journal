# 07: Stroke and putting entry

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer records each Stroke with two taps and all putts on a hole with two taps, using the layout settled in ticket 01.

**Blocked by:** 01 (Entry screen prototype), 06 (Start a Round with stroke counts only)

**Status:** resolved

- [x] The decisions recorded in ticket 01 are followed
- [x] All Stroke Results in the requirements are available, and the starting position is filled in
- [x] OB or a lost ball adds 1 and replays from the same place; the forward drop adds 2
- [x] A hazard adds 1, and the Recorder picks where the ball was dropped
- [x] "+1 penalty" can be added to any Stroke
- [x] The putting panel records First Putt Distance and number of putts, then completes the hole
- [x] Holing out from off the green completes the hole with no putts
- [x] Entries can be undone, and earlier Strokes corrected
- [x] A hole can still be saved as a Count-only Hole
- [x] The browser test is started: it plays several holes, including a penalty and a 3-putt, and checks the score

## Comments

**2027-01-02, agent:** Built. Before the next push, apply the new migration to the live database (`docs/deployment.md`, "Release a change").

- Checked: the API sync scenario, the browser test, and a run through corrections, undo, lost signal and a change from a second phone, all in desktop Chrome at 360 x 600. Not checked: a real phone or the live database.
- The browser test is `backend/tests/test_browser.py`. It sits with the backend tests to share their database and stand-in login.
- Every entry is sent to the API as a whole hole while the golfer plays on, so a half-recorded hole survives closing the app. Only complete holes count towards the score.
- If a save fails, the screen says so and offers "Save again". The next entry also sends whatever is missing. Until ticket 10, leaving the Round or closing the app first loses what was not saved.
- If another phone changed the hole first, that version stays and is shown, even while this phone is still sending. One gap is left for ticket 10: after a failed save and more changes here, this phone's version can still replace the other one.

Choices made here, to confirm or change after trying it:

- "+1 penalty", "Undo" and the move to the next hole work as in the prototype. Both buttons name the hole just completed until the next one has a Stroke.
- Tapping an entry in the row above the clubs corrects it: club, Stroke Result, where it was played from, penalties, or removing it. A Stroke that was forgotten cannot be inserted between two others.
- Undo steps back through every change since the Round was opened. After that it removes the last entry of the hole.
- "Count only" replaces the Strokes on that hole, and the next hole starts with Strokes again.
- Putts are one count with no Penalty Strokes of their own, so a penalty while putting goes on the last Stroke before the green. A ball putted off the green cannot be described: count it as putts, or use "Count only".
- A corrected "Ball on" is saved with the next Stroke, so it has to be chosen again if the app is closed in between.
