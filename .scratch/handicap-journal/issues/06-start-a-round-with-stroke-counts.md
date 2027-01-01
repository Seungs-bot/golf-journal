# 06: Start a Round with stroke counts only

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer starts a solo Round and records the number of strokes on each hole.

**Blocked by:** 04 (Official Courses)

**Status:** resolved

- [x] The user picks any Course they can see, then 18 holes, or the front or back 9 of an 18-hole Course
- [x] The user picks a Tee, which decides the ratings used
- [x] Each hole can be saved as a Count-only Hole and changed afterwards
- [x] The running total and score against par are shown
- [x] An open Round can be left and resumed, including after closing the app
- [x] Holes are sent whole with a revision number, so sending one twice or out of order does no harm
- [x] Only the Player can see the Round at this stage, and the permissions scenario covers this

## Comments

**2027-01-02, agent:** Built. Before the next push, apply the new migration to the live database (`docs/deployment.md`, "Release a change").

- Checked: the API permissions scenario, the start of the sync scenario, and the whole flow in desktop Chrome at 360 x 600 against a temporary database and a stand-in login service. That run included a lost answer, a change from a second phone, leaving during a slow save, and coming back in a new window. Not checked: a real phone or the live database.
- **Played Tees (left open by ticket 04):** a Tee that has been played cannot be removed from its Course version, and the number of holes of a played version cannot change. The API refuses the edit and says why. Until ticket 19 adds Course Changes, a Tee that no longer exists therefore stays on the list once played.
- Holes are saved one at a time while the user waits, usually well under a second. If a save fails, the hole and the Scorecard both say so until it is recorded again, or until the user leaves the Round. Keeping unsent holes on the phone is ticket 10.
- A revision the server already has, or an older one, is ignored, and the answer says what is saved. So if two phones of the same Player change a hole, the first to arrive stays and the other phone is told.
- Limits chosen here, not in the requirements: 1 to 30 strokes on a hole.
- A saved hole can be changed but not emptied again. Undo is in ticket 07.
- Every Round is open and stays on the home screen, because finishing and deleting come in ticket 09. A Round started by mistake cannot be removed until then.
- `scorecards` has no Recorder, takeover number, Guest name or finished time yet. Tickets 09, 15 and 17 add them.
