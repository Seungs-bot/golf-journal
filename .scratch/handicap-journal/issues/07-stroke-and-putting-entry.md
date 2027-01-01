# 07: Stroke and putting entry

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer records each Stroke with two taps and all putts on a hole with two taps, using the layout settled in ticket 01.

**Blocked by:** 01 (Entry screen prototype), 06 (Start a Round with stroke counts only)

**Status:** ready-for-agent

- [ ] The decisions recorded in ticket 01 are followed
- [ ] All Stroke Results in the requirements are available, and the starting position is filled in
- [ ] OB or a lost ball adds 1 and replays from the same place; the forward drop adds 2
- [ ] A hazard adds 1, and the Recorder picks where the ball was dropped
- [ ] "+1 penalty" can be added to any Stroke
- [ ] The putting panel records First Putt Distance and number of putts, then completes the hole
- [ ] Holing out from off the green completes the hole with no putts
- [ ] Entries can be undone, and earlier Strokes corrected
- [ ] A hole can still be saved as a Count-only Hole
- [ ] The browser test is started: it plays several holes, including a penalty and a 3-putt, and checks the score
