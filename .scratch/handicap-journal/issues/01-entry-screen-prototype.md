# 01: Entry screen prototype

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A throwaway phone screen for playing through a few made-up holes, to find out whether two-tap entry feels fast enough on a course. It covers Strokes, penalties and the putting panel. Use the `prototype` skill. It has no login and saves nothing, and its code is not reused.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Note:** The user must try it on a phone before this ticket can close.

- [x] A Stroke takes two taps (club, then Stroke Result), and the starting position fills itself in
- [x] On the green, First Putt Distance and number of putts complete the hole in two taps; 4+ asks for the exact number
- [x] OB, the forward drop after OB, hazard and "+1 penalty" all give the right count
- [x] An entry can be undone
- [x] The user can open it on their own phone
- [x] The user has tried it, and their verdict and any layout decisions are recorded under `## Comments` in this ticket for ticket 07

## Comments

**2027-01-01, agent:** The prototype is built and waiting for the user to try it on a phone.

- Open it: https://claude.ai/artifact/Np3qcPytaAFNwiqRkrdFaP (private to the user, so the phone must be signed in to the same Claude account)
- Code: branch `prototype/entry-screen`, `prototypes/entry-screen/index.html`. Not for merging.
- Three layouts to compare, switched at the top: A (clubs and Stroke Results on one screen), B (one step at a time, largest buttons), C (tap a picture of the hole).
- Checked so far: a scripted run of four holes in each layout at 360 x 600 in desktop Chrome, covering OB, forward drop, hazard, "+1 penalty", 5 putts, holing out and undo. Not checked on a real phone.

Assumptions the prototype makes, to confirm or change along with the verdict:

- After OB it replays from the same place (+1) without asking. A button switches to the forward drop (+2), so the usual case stays at two taps.
- After a forward drop the ball is taken to be on the fairway. The requirements do not say. Tapping "Ball on" corrects it.
- A hazard needs a third tap, for where the ball was dropped.
- Completing a hole moves straight to the next one. Undo goes back.
- Until the first Stroke of the next hole, "+1 penalty" goes on the hole just finished, and the button names that hole.
- Undo clears a half-made entry first, then removes the last full one.

To watch for in the trial:

- Undo, "+1 penalty" and "Ball on" are in the same place in all three layouts, so say if they should move.
- In layout B the results replace the clubs, so a double tap could record a wrong Stroke Result.
- The times on the last screen run only from the club tap to the result tap. They leave out finding the club.

**Verdict and layout decisions (user, 2027-01-01):**

- Two-tap entry feels good enough to build.
- Use layout A, two grids: clubs above Stroke Results on one screen. On the green, First Putt Distance above number of putts.
- After OB, replay from the same place (+1) by default, with a button to switch to the forward drop (+2).
- After a forward drop, the ball counts as on the fairway.

The user did not comment on the other assumptions above, so ticket 07 can start from them. This settles the arrangement and the rules, not the final look: colours, type and button styling are still open.
