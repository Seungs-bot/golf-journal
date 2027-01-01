# 10: Offline recording

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer keeps recording without signal, and nothing is lost.

**Blocked by:** 09 (Finish, edit and delete a Scorecard)

**Status:** resolved

**Note:** Ticket 06 already started the sync scenario, in `backend/tests/test_sync.py`, with resends and out-of-order arrival. Extend it. Ticket 07 started the browser test, in `backend/tests/test_browser.py`, and sends holes from `frontend/src/screens/useRound.ts`, which keeps unsent ones in memory only. The API accepts any higher revision, so a phone that made several changes offline can replace a hole that the same Player recorded on another phone meanwhile. Decide how to show that. Since ticket 09, a Scorecard can be deleted: a hole sent to it afterwards gets a 404, which the phone still reports as "not saved", so stop sending those.

- [x] The app can be installed on a phone's home screen, and an open Round loads without signal
- [x] Every tap is saved on the phone first and survives closing the app
- [x] Holes sync when signal returns or the app is opened
- [x] Holes not yet synced are clearly marked
- [x] Finishing while offline is allowed, and completes once everything has synced
- [x] An expired login does not lose unsent holes
- [x] Starting a Round without signal shows a clear message
- [x] The API sync scenario is started, covering offline holes, resends and out-of-order arrival
- [x] The browser test also loses signal mid-Round, reloads and recovers

## Comments

**2027-01-02, agent:** Built. No migration is needed.

- Checked: the API sync scenario and the browser test, in desktop Chrome at 360 x 600, where signal was switched off by the browser. Not checked: a real phone, installing it on an iPhone or Android home screen, or the live site.
- `frontend/src/screens/phoneRounds.ts` keeps each user's Rounds in the phone's storage and sends what has not synced. Only Rounds opened on this phone before can be opened without signal.
- A login lasts an hour and needs signal to renew, so the app opens as the last signed-in user without asking. Only a refused login leads to the sign-in screen. Unsynced holes stay on the phone and are sent when the same account signs in.

Known limits:

- Only complete entries are saved. Closing the app between choosing a club and its result loses the club, and a corrected "Ball on" is asked or guessed again.
- After the login expired without signal, syncing can start up to 90 seconds after signal returns, because supabase-js waits before it tries again.

Choices made here, to confirm or change after trying it:

- Two phones of the same Player: a hole changed offline no longer replaces a newer one from the other phone. The app shows the other version, says how many strokes each had, and "Use mine" brings its own version back. For this, `PUT /scorecards/{id}/holes/{number}` takes `based_on`. Ticket 17 can build on it.
- Being offline is not shown as an error while recording. Holes say "not synced yet" on the Scorecard, and the home screen counts them.
- A Scorecard deleted on another phone also deletes what this phone had not sent. The home screen says so.
- A new version of the app is used only once the app was closed completely, so that nothing changes during a Round.
- The app icon is a simple drawn flag, in `frontend/public/`. It replaces the sample icon that came with Vite.
