# 08: Club Sets

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer sees only the clubs they carry when recording.

**Blocked by:** 07 (Stroke and putting entry)

**Status:** resolved

**Note:** Since ticket 07, the clubs that can be recorded are a fixed list: `Club` in `backend/src/golf_journal/models.py`, with their pictures in `frontend/src/clubs.ts`. It has no 3i, 4i or other clubs a golfer may carry, so add those.

- [x] A new user starts with a standard Club Set and can save changes to it
- [x] Each Round begins with the saved Club Set, which can be adjusted for that Round without changing the saved one
- [x] Likely clubs for the situation appear first
- [x] Removing a club does not alter Strokes already recorded with it

## Comments

**2027-01-02, agent:** Built. Before the next push, apply the new migration to the live database (`docs/deployment.md`, "Release a change").

- Checked: the API permissions scenario, the browser test, and the new screens in desktop Chrome at 360 x 600. Not checked: a real phone or the live database.
- "My Club Set" on the home screen changes the saved set. "Change clubs" adjusts the set of one Round, before starting it or later from its Scorecard. The later change also works without signal and syncs afterwards.
- 11 clubs were added: 4W, 7W, 9W, 2H, 3H, 5H, 6H, 7H, 2i, 3i and 4i.
- Each Scorecard has its own copy of the Club Set (`scorecards.club_set`). Rounds from before this ticket have the standard one.
- A Stroke can have a club that is not in the set. Correcting that Stroke still offers it.

Choices made here, to confirm or change after trying it:

- The standard set is the 14 clubs that could be recorded until now: Driver, 3W, 5W, 4H, 5i to 9i, PW, GW, SW, LW and Putter.
- A Club Set has 1 to 14 clubs, as the rules of golf allow 14. More would also not fit on the recording screen.
- The order of the clubs follows from where the ball is, in `frontend/src/clubs.ts`. Tee: longest first, but irons first on a par 3. Fairway and rough: irons, wedges, hybrids, woods, putter, with the driver last, so woods also come late for the second Stroke on a par 5. Bunker: wedges first, shortest first. Edge of green: putter, then wedges, shortest first. So a club's key moves between Strokes, which may be slower than a fixed place.
- If two phones change the clubs of the same Round, the last change to arrive stays.
