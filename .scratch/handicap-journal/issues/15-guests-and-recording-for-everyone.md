# 15: Guests and recording for everyone

**Spec:** [Handicap Journal](../spec.md)

**What to build:** One golfer records for up to four Players on one phone.

**Blocked by:** 08 (Club Sets), 09 (Finish, edit and delete a Scorecard)

**Status:** ready-for-agent

**Note:** If ticket 10 is done, recording for several Players must also work offline. Since ticket 08, a Scorecard saved without a Club Set gets the standard one from the database.

- [ ] Guests can be added by name when starting a Round, up to 4 Players in total
- [ ] Each Player has their own Tee; a Guest starts with the standard Club Set, which can be adjusted
- [ ] The Recorder can move between Players on a hole quickly
- [ ] Each Scorecard is finished separately
- [ ] Whoever added a Guest can edit that Guest's finished Scorecard
- [ ] Guests' Scorecards do not affect the recording user's statistics or handicaps
- [ ] The permissions scenario covers Guest Scorecards
