# 19: Course Corrections, Course Changes and edit history

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A Course editor decides whether an edit affects past Rounds, and edits can be traced.

**Blocked by:** 05 (Personal Courses), 13 (Both handicaps from 18-hole Rounds)

**Status:** ready-for-agent

- [ ] Saving an edit asks whether it is a Course Correction or a Course Change, explaining each in plain words
- [ ] A Course Correction updates the existing version, so past handicaps and statistics are recalculated
- [ ] A Course Change creates a new version used only by future Rounds
- [ ] This works for both Official Courses and Personal Courses
- [ ] The edit history shows who changed what, when, and the old values
- [ ] The existing handicap test is extended with a Course Correction that changes past results
