# 19: Course Corrections, Course Changes and edit history

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A Course editor decides whether an edit affects past Rounds, and edits can be traced.

**Blocked by:** 05 (Personal Courses), 13 (Both handicaps from 18-hole Rounds)

**Status:** ready-for-agent

**Note:** Since ticket 06, an edit that removes a played Tee, or changes the number of holes of a played version, is refused. Keep that for Course Corrections. A Course Change must allow both, and the refusal should then suggest one.

- [ ] Saving an edit asks whether it is a Course Correction or a Course Change, explaining each in plain words
- [ ] A Course Correction updates the existing version, so past handicaps and statistics are recalculated
- [ ] A Course Change creates a new version used only by future Rounds
- [ ] This works for both Official Courses and Personal Courses
- [ ] The edit history shows who changed what, when, and the old values
- [ ] The existing handicap test is extended with a Course Correction that changes past results
