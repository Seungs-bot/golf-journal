# 10: Offline recording

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer keeps recording without signal, and nothing is lost.

**Blocked by:** 09 (Finish, edit and delete a Scorecard)

**Status:** ready-for-agent

**Note:** Ticket 06 already started the sync scenario, in `backend/tests/test_sync.py`, with resends and out-of-order arrival. Extend it. Ticket 07 started the browser test, in `backend/tests/test_browser.py`, and sends holes from `frontend/src/screens/useRound.ts`, which keeps unsent ones in memory only. The API accepts any higher revision, so a phone that made several changes offline can replace a hole that the same Player recorded on another phone meanwhile. Decide how to show that. Since ticket 09, a Scorecard can be deleted: a hole sent to it afterwards gets a 404, which the phone still reports as "not saved", so stop sending those.

- [ ] The app can be installed on a phone's home screen, and an open Round loads without signal
- [ ] Every tap is saved on the phone first and survives closing the app
- [ ] Holes sync when signal returns or the app is opened
- [ ] Holes not yet synced are clearly marked
- [ ] Finishing while offline is allowed, and completes once everything has synced
- [ ] An expired login does not lose unsent holes
- [ ] Starting a Round without signal shows a clear message
- [ ] The API sync scenario is started, covering offline holes, resends and out-of-order arrival
- [ ] The browser test also loses signal mid-Round, reloads and recovers
