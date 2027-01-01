# 09: Finish, edit and delete a Scorecard

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer finishes their Scorecard, finds it in their history, and can correct or delete it later.

**Blocked by:** 07 (Stroke and putting entry)

**Status:** resolved

- [x] A summary before finishing shows each hole and flags missing ones
- [x] A Scorecard can be finished with holes missing, and is then marked unfinished for handicap purposes
- [x] Finished Scorecards appear in the user's history
- [x] The Player can edit a finished Scorecard
- [x] The Player can delete their Scorecard after confirming, without affecting anyone else's
- [x] The permissions scenario covers editing and deleting

## Comments

**2027-01-02, agent:** Built. Before the next push, apply the new migration to the live database (`docs/deployment.md`, "Release a change").

- Checked: the API permissions scenario, the browser test, and a run through the last hole, lost signal and the phone's Back button in desktop Chrome at 360 x 600. Not checked: a real phone or the live database.
- `scorecards.finished_at` says when a Scorecard was finished. Whether holes are missing is never stored: a finished Scorecard counts towards handicaps only once every hole is complete, so adding a missing hole later is enough.
- Deleting the last Scorecard in a Round also deletes the Round. Nobody can join a Round yet, so the test puts a second Player in directly through the database.

Choices made here, to confirm or change after trying it:

- Completing the last hole opens the summary. "Finish" on the Scorecard opens it at any time.
- "Finish" waits while a hole is being saved. If that fails, it stays disabled until "Save again" works. Ticket 10 replaces this with finishing offline.
- The home screen lists Rounds under "Still open" and "History". Rounds from before this ticket are all still open.
- A finished Scorecard is corrected by tapping a hole, like an open one. It stays finished, and there is no way to reopen it.
- An open Scorecard can be deleted too, for a Round started by mistake.
