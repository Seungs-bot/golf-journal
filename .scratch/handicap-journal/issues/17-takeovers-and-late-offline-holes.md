# 17: Takeovers and late offline holes

**Spec:** [Handicap Journal](../spec.md)

**What to build:** A Player can take over their own Scorecard at any point, and late offline holes never overwrite theirs.

**Blocked by:** 10 (Offline recording), 16 (Join by QR code and live Scorecards)

**Status:** ready-for-agent

- [ ] Any signed-in user in the Round can be recorded by another Player, and can take over their own Scorecard at any point
- [ ] The previous Recorder is told, and can no longer record on that Scorecard
- [ ] Late holes from the previous Recorder fill only empty holes (ADR 0002)
- [ ] Where both have a hole, the current version stays and the Player is shown the difference
- [ ] The Player can keep their version or accept the other
- [ ] The sync scenario is extended with a takeover and a late conflict
