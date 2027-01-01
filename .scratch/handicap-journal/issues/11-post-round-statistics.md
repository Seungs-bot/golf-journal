# 11: Post-round statistics

**Spec:** [Handicap Journal](../spec.md)

**What to build:** After a Round, a golfer sees which area wasted the most strokes.

**Blocked by:** 09 (Finish, edit and delete a Scorecard)

**Status:** ready-for-agent

**Note:** Since ticket 07, `strokes` says whether OB was replayed or dropped forward. A penalty while putting is saved on the last Stroke before the green. Since ticket 08, a 2i can be recorded, but the requirements only put 3-5 irons in the long game, so decide where it belongs.

- [ ] All six areas are shown with the measures in the requirements
- [ ] Wasted Strokes follow the rules in the requirements, and no stroke is counted twice
- [ ] One headline names the area with the most Wasted Strokes, and reads sensibly when there are none or a tie
- [ ] Approach accuracy is shown beside Wasted Strokes
- [ ] Count-only Holes are left out, and the page says how many were
- [ ] An area with no Strokes says so instead of showing 0%
- [ ] Editing a Scorecard changes its statistics, as nothing calculated is stored
- [ ] One dense calculation test uses a few realistic Scorecards to exercise every rule and area
