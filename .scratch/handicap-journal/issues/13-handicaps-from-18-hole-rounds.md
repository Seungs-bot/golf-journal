# 13: Both handicaps from 18-hole Rounds

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A golfer sees their Verified Handicap and Personal Handicap, and how each has changed.

**Blocked by:** 05 (Personal Courses), 09 (Finish, edit and delete a Scorecard)

**Status:** ready-for-agent

**Note:** 9-hole Rounds are handled in ticket 14. Until then they are shown as not counted. Since ticket 09, `scorecards.finished_at` is set even if holes are missing. Such a Scorecard is unfinished for handicaps, so check that every hole is complete too.

- [ ] The World Handicap System table and rounding rules are checked against the published rules, with the source noted
- [ ] Both handicaps follow the steps in the technical plan
- [ ] The Verified Handicap uses only Official Courses; the Personal Handicap uses every Course with ratings and stroke indexes
- [ ] A user can enter a Self-declared Handicap, and each calculated handicap replaces it separately after 54 holes
- [ ] A history graph is shown for both
- [ ] Each Scorecard that did not count says why
- [ ] Both are labelled as not issued by a golf authority, and only the golfer can see them
- [ ] Scorecards still display and count after a Personal Course is unshared or deleted
- [ ] One dense calculation test uses a history worked out by hand, covering limited holes and both handicaps
