# 01: Entry screen prototype

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A throwaway phone screen for playing through a few made-up holes, to find out whether two-tap entry feels fast enough on a course. It covers Strokes, penalties and the putting panel. Use the `prototype` skill. It has no login and saves nothing, and its code is not reused.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

**Note:** The user must try it on a phone before this ticket can close.

- [x] A Stroke takes two taps (club, then Stroke Result), and the starting position fills itself in
- [x] On the green, First Putt Distance and number of putts complete the hole in two taps; 4+ asks for the exact number
- [x] OB, the forward drop after OB, hazard and "+1 penalty" all give the right count
- [x] An entry can be undone
- [ ] The user can open it on their own phone
- [ ] The user has tried it, and their verdict and any layout decisions are recorded under `## Comments` in this ticket for ticket 07

## Comments

**2027-01-01, agent:** The prototype is built and waiting for the user to try it on a phone.

- Open it: https://claude.ai/artifact/Np3qcPytaAFNwiqRkrdFaP (private to the user, so the phone must be signed in to the same Claude account)
- Code: branch `prototype/entry-screen`, `prototypes/entry-screen/index.html`. Not for merging.
- Three layouts to compare, switched at the top: A (clubs and results on one screen), B (one step at a time, largest buttons), C (tap a picture of the hole).
- Checked so far: a scripted run of four holes in each layout at 360 x 600 in desktop Chrome, covering OB, forward drop, hazard, "+1 penalty", 5 putts, holing out and undo. Not checked on a real phone.

Assumptions the prototype makes, to confirm or change along with the verdict:

- After OB it replays from the same place (+1) without asking. A button switches to the forward drop (+2), so the usual case stays at two taps.
- After a forward drop the ball is taken to be on the fairway. The requirements do not say. Tapping "Ball on" corrects it.
- A hazard needs a third tap, for where the ball was dropped.
- Completing a hole moves straight to the next one. Undo goes back.

**Verdict and layout decisions:** to be added by the user.
