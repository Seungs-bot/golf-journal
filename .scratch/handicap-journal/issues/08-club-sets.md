# 08: Club Sets

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer sees only the clubs they carry when recording.

**Blocked by:** 07 (Stroke and putting entry)

**Status:** ready-for-agent

**Note:** Since ticket 07, the clubs that can be recorded are a fixed list: `Club` in `backend/src/golf_journal/models.py`, with their pictures in `frontend/src/clubs.ts`. It has no 3i, 4i or other clubs a golfer may carry, so add those.

- [ ] A new user starts with a standard Club Set and can save changes to it
- [ ] Each Round begins with the saved Club Set, which can be adjusted for that Round without changing the saved one
- [ ] Likely clubs for the situation appear first
- [ ] Removing a club does not alter Strokes already recorded with it
