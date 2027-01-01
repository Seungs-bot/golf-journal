# 20: Make a Personal Course official

**Spec:** [Handicap Journal](../spec.md)

**What to build:** An Admin copies a well-entered Personal Course into the official list, and golfers can bring past Scorecards with them.

**Blocked by:** 05 (Personal Courses), 13 (Both handicaps from 18-hole Rounds)

**Status:** ready-for-agent

**Note:** Since ticket 06, a Scorecard's pars and stroke indexes are read from its Round's Course version, which is always the version its Tee belongs to. Once a Scorecard can move, read them from its Tee's version instead, as the technical plan says.

- [ ] An Admin can review a shared Personal Course and copy it into the official list
- [ ] Missing details must be filled in first
- [ ] The owner keeps their Personal Course unchanged
- [ ] A Player can move their own past Scorecard to the official version when Tee and pars match
- [ ] A moved Scorecard counts towards the Verified Handicap, and other Players' Scorecards are unaffected
- [ ] A Scorecard that cannot be moved says why
- [ ] The permissions scenario covers copying and moving
