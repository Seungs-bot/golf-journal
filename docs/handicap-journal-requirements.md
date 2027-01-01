# Handicap Journal: functional requirements

Status: confirmed 2027-01-01. Terms are defined in [GLOSSARY.md](../GLOSSARY.md).

## Purpose

Help a golfer see which part of their play costs them strokes, and whether their handicap is improving. The first version is for a small group of friends.

## 1. Users and access

- 1.1 Users sign in with Google.
- 1.2 An Admin is a normal user with extra rights. An Admin can make other users Admins.
- 1.3 A Guest needs only a name. They can later claim their Scorecard through a link, which adds it to their history.
- 1.4 Everyone in a Round sees all of its Scorecards live. Long-term statistics and handicaps are private to each user.

## 2. Courses

- 2.1 A Course has a name, 9 or 18 holes, a par for each hole, a stroke index for each hole, and one or more Tees. Each Tee has a Course Rating and Slope Rating, used for every Player whatever their gender.
- 2.2 Only Admins add and edit Official Courses. All details are compulsory.
- 2.3 Any user can create a Personal Course, and only its owner can edit it. Ratings and stroke index are optional.
- 2.4 A Personal Course is private until its owner shares it with everyone. Everyone in a Round can see the Course being played.
- 2.5 If a Personal Course is unshared or deleted, past Rounds keep their copy of its details.
- 2.6 When saving an edit, the editor chooses a Course Correction (past Rounds are recalculated) or a Course Change (only future Rounds are affected).
- 2.7 The app keeps a history of who changed what.
- 2.8 An Admin can copy a Personal Course into the official list. The owner keeps the original. A Player can move a past Round to the official version if the Tee and par match.

## 3. Starting a Round

- 3.1 A user picks a Course and the holes to be played, then adds up to 4 Players in total.
- 3.2 Others join by QR code or link.
- 3.3 Each Player picks a Tee.
- 3.4 A user has a saved Club Set, which starts from a standard set. Each Round begins with it. Guests begin with the standard set. Anyone's set can be adjusted for that Round.

## 4. Recording

- 4.1 Each Scorecard has one Recorder at a time. It starts as whoever added the Player, and the Player can take over at any point.
- 4.2 A Stroke needs two inputs: club and Stroke Result. Results are fairway, rough, bunker, edge of green, green, hazard, OB and holed.
- 4.3 The starting position is filled in from the previous Stroke Result.
- 4.4 On the green, the Recorder picks the First Putt Distance (short: under 2m, medium: 2-8m, long: over 8m) and the number of putts (1, 2, 3, 4+). This completes the hole.
- 4.5 Choosing 4+ asks for the exact number.
- 4.6 Penalties:
  - OB or lost ball adds 1, and the next Stroke is from the same place.
  - A quick alternative after OB adds 2, with the ball dropped forward.
  - Hazard adds 1, and the Recorder picks where the ball was dropped.
  - A "+1 penalty" button covers anything else.
- 4.7 Any hole can be saved as a Count-only Hole.
- 4.8 Recording continues without signal and syncs later. Starting or joining a Round needs signal.

## 5. Finishing and editing

- 5.1 The Recorder finishes each Scorecard separately, after a summary that flags missing holes.
- 5.2 Afterwards only the Player can edit it. For an unclaimed Guest, whoever added them can.
- 5.3 Edits update statistics and handicaps.
- 5.4 A Player can delete their own Scorecard without affecting the others.

## 6. Statistics

- 6.1 Count-only Holes count towards the score but not towards the statistics below.
- 6.2 Six areas are reported:

| Area | Strokes included | Main measure |
|---|---|---|
| Tee shots | First stroke on par 4s and 5s | Fairway, rough or trouble % |
| Long game | Other woods, hybrids and 3-5 irons | Trouble % |
| Approach | 6-9 irons, plus all par 3 tee shots | Green hit % |
| Wedges and chips | Wedges from off the green, except bunkers | Green hit % |
| Bunkers | Any stroke from a bunker | Out in one % |
| Putting | All putts | Putts by First Putt Distance |

- 6.3 A Wasted Stroke is any of:
  - a Penalty Stroke, or the replayed stroke after OB
  - an extra stroke needed to get out of a bunker
  - a chip or wedge that misses the green
  - a putt after the second, or after the first from short distance
- 6.4 Each Round shows one headline naming the area with the most Wasted Strokes.
- 6.5 Trends across the last 5-10 Rounds are shown more prominently than a single Round.
- 6.6 Approach accuracy appears beside Wasted Strokes, because missed approaches are not counted as wasted.

## 7. Handicaps

- 7.1 The Verified Handicap uses only Rounds on Official Courses. The Personal Handicap uses Rounds on all Courses that have ratings and a stroke index.
- 7.2 Both follow the World Handicap System formula and are labelled as not issued by a golf authority.
- 7.3 Both need 54 holes. Until then, a Self-declared Handicap is shown if the user entered one. Each is replaced separately once it has enough Rounds.
- 7.4 18-hole Rounds count, two 9-hole Rounds combine into one, and unfinished Rounds do not count.
- 7.5 For 9 holes played on an 18-hole Course, half the Course Rating is used.
- 7.6 The official adjustments for daily playing conditions and for sudden handicap rises are left out.
- 7.7 Scores are trusted without confirmation from another Player. Solo Rounds count.

## Not in the first version

Swing Journal, other scoring formats, distance for every stroke, friend lists, leaderboards, photos, GPS, weather, and Scorecard confirmation by another Player.
