# Handicap Journal

**Status:** ready-for-agent

Terms in bold or capitals are defined in `GLOSSARY.md`. Exact rules are in `docs/handicap-journal-requirements.md` ("requirements") and `docs/handicap-journal-technical-plan.md` ("technical plan"). If this spec and those documents disagree, stop and ask.

## Problem Statement

A golfer's score says how many strokes they took, not where they lost them. After a Round they cannot tell whether the driver, irons, wedges, bunker play or putting needs work, and ordinary scorecards keep no record of it. They also have no easy way to see their handicap change over time, or to keep score for friends in one place.

## Solution

A web app, installable on a phone, for recording Rounds as they are played. Each Stroke takes two taps: club and Stroke Result. Putting takes two taps in total. One person can record for everyone, or each Player can record their own Scorecard, and recording works without signal.

After the Round, the app shows which area wasted the most strokes and how each area is trending. It also calculates two handicaps: a Verified Handicap from Official Courses only, and a Personal Handicap from all rated Courses.

## User Stories

### Access

1. As a golfer, I want to sign in with Google, so that I need no new password.
2. As an Admin, I want to use my normal account, so that there is no second login to protect.
3. As an Admin, I want to make another user an Admin, so that someone else can help maintain Official Courses.
4. As a golfer, I want my long-term statistics and handicaps kept private, so that only I see them.

### Courses

5. As an Admin, I want to add an Official Course with pars, stroke indexes, Tees and ratings, so that Rounds on it count towards the Verified Handicap.
6. As an Admin, I want missing details rejected, so that every Official Course can be used for handicaps.
7. As a golfer, I want to create a Personal Course, so that I can play somewhere not on the official list.
8. As a golfer, I want to leave out ratings and stroke indexes, so that I can start playing without them.
9. As a golfer, I want to be told when missing details stop a Round counting towards my Personal Handicap, so that I know what to add.
10. As a Course owner, I want to share my Personal Course with everyone, so that friends need not enter it again.
11. As a Course owner, I want to be the only one who can edit it, so that its details stay as I entered them.
12. As a golfer, I want past Rounds kept when a Personal Course is unshared or deleted, so that I lose no history.
13. As a Course editor, I want to save an edit as a Course Correction, so that past Rounds are recalculated with the right details.
14. As a Course editor, I want to save an edit as a Course Change, so that past Rounds keep the layout they were played on.
15. As an Admin, I want to see who changed what and when, so that I can trace mistakes.
16. As an Admin, I want to copy a Personal Course into the official list, so that I need not retype it.
17. As a golfer, I want to move a past Scorecard to the official version when Tee and par match, so that it counts towards my Verified Handicap.

### Starting a Round

18. As a golfer, I want to choose a Course and play 18 holes, the front 9 or the back 9, so that the Round matches what I played.
19. As a golfer, I want to choose my Tee, so that the right ratings are used.
20. As a golfer, I want to save my Club Set, so that I see only clubs I carry.
21. As a golfer, I want to adjust my Club Set for one Round, so that my saved set stays the same.
22. As a golfer, I want to add Guests by name, so that friends can play without signing in.
23. As a golfer, I want to adjust a Guest's Club Set, so that their Strokes are recorded accurately.
24. As a golfer, I want to join a Round by QR code or link, so that joining on the first tee is quick.

### Recording

25. As a Recorder, I want to enter a Stroke with two taps, so that recording does not slow play.
26. As a Recorder, I want the starting position filled in for me, so that I do not enter it twice.
27. As a Recorder, I want to enter all my putts with two taps, so that a 3-putt is no slower than a 1-putt.
28. As a Recorder, I want penalties added automatically after OB or a hazard, so that the count is right.
29. As a Recorder, I want to choose the forward drop for 2 Penalty Strokes after OB, so that I can follow the local rule.
30. As a Recorder, I want a "+1 penalty" button, so that I can record unusual penalties.
31. As a Recorder, I want to save only a stroke count for a hole, so that I can keep up when recording for four people.
32. As a Recorder, I want to undo or correct an entry, so that a wrong tap is easy to fix.
33. As a Recorder, I want to record for every Player in the Round, so that only one phone is needed.
34. As a Player, I want to take over my own Scorecard, so that I can record my own Strokes.
35. As a Recorder, I want recording to work without signal, so that I never lose Strokes.
36. As a Recorder, I want to see which holes are not synced yet, so that I know to open the app again later.
37. As a Player, I want late offline holes to fill gaps without overwriting mine, so that nothing changes silently.
38. As a Player, I want to see where a late hole differs from mine, so that I can decide which is right.
39. As a Player, I want to see everyone's Scorecards within about 15 seconds, so that we can follow the Round.

### Finishing

40. As a Recorder, I want a summary that flags missing holes before finishing, so that the Scorecard is complete.
41. As a Player, I want to edit my finished Scorecard, so that I can fix mistakes later.
42. As a Player, I want to delete my Scorecard without affecting others, so that I control my history.
43. As the person who added a Guest, I want to edit their finished Scorecard until it is claimed, so that mistakes can be fixed.
44. As a Guest, I want to claim my Scorecard by signing in through a link, so that it joins my history.

### Statistics

45. As a golfer, I want results for tee shots, long game, approach, wedges and chips, bunkers and putting, so that I know what to practise.
46. As a golfer, I want one headline naming the area with the most Wasted Strokes, so that I get the main point at a glance.
47. As a golfer, I want approach accuracy beside Wasted Strokes, so that missed greens are not hidden.
48. As a golfer, I want trends over my last 5-10 Rounds, so that one bad day does not mislead me.
49. As a golfer, I want to know when holes were left out of the statistics, so that I can judge how complete they are.

### Handicaps

50. As a golfer, I want a Verified Handicap and a Personal Handicap, so that I can see both a stricter and a fuller measure.
51. As a golfer, I want to see each handicap's history, so that I can tell whether I am improving.
52. As a new golfer, I want to enter a Self-declared Handicap, so that I have a starting point before 54 holes.
53. As a golfer, I want to see why a Round did not count, so that the number makes sense.
54. As a golfer, I want pairs of 9-hole Rounds to count, so that short Rounds are useful.
55. As a golfer, I want both handicaps labelled as not issued by a golf authority, so that nobody mistakes them for official ones.

## Implementation Decisions

- **Repository**: one repository with a frontend and a backend folder. The Python project and its virtual environment belong to the backend folder and are managed with uv. The Python project currently at the root is unused boilerplate and moves there.
- **Frontend**: React, TypeScript and Vite, installable as a PWA, designed for phones first. API types are generated from the backend's schema.
- **Backend**: FastAPI, SQLAlchemy and Alembic. All data goes through it (ADR 0001). It checks the Supabase login token on every request and makes every permission decision.
- **Hosting**: two Vercel projects and a Supabase free project, with backend and database in Singapore. A nightly job makes an encrypted backup. Target cost is $0 a month.
- **Data model**: as listed in the technical plan. A Scorecard's Tee decides which Course version it is scored against.
- **Course versions**: a Course Change creates a version. A Course Correction edits the existing version and logs the old values.
- **Saving holes**: the phone saves each tap locally, then sends whole holes. Each hole carries a revision number and the Scorecard's takeover number, so resending is safe.
- **Late holes**: holes with an old takeover number fill gaps but never overwrite (ADR 0002).
- **Live Scorecards**: other phones fetch updates about every 15 seconds while a Round is open.
- **Calculations**: statistics and handicaps are plain functions with no database access. Results are never stored.
- **Handicap formula**: as set out in the technical plan. The World Handicap System table and rounding rules must be checked against the published rules before use.
- **Guests**: a Guest must sign in and claim their Scorecard before recording it themselves.

## Testing Decisions

Keep tests few, dense and deep. Each should cover a lot of ground through external behaviour. Do not write many small tests, or tests that only restate the code.

There are three seams and no others:

1. **Calculation functions**: Scorecards in, results out.
   - Handicap: a full history worked out by hand, covering 9-hole pairs, limited holes, both handicaps and a Course Correction.
   - Statistics: a few realistic Scorecards that together exercise every Wasted Stroke rule and all six areas.
2. **HTTP API with a real Postgres database**:
   - Sync: one scenario covering offline holes, resends, a takeover and a late conflict.
   - Permissions: one scenario covering who can read and edit Scorecards and Courses.
3. **Browser**: one test that plays a Round, including losing signal.

Later tickets extend these scenarios instead of adding new test files. There is no prior art, as the codebase is new.

## Out of Scope

- The Swing Journal
- Match play, Stableford, skins and other scoring formats
- Distance for every Stroke
- Friend lists, leaderboards, photos, GPS and weather
- Confirmation of a Scorecard by another Player
- Official handicaps, and the official adjustments for playing conditions and sudden handicap rises
- App Store apps

## Further Notes

- Two-tap entry is the riskiest part of the idea, so a throwaway prototype is tried on a phone before the real entry screen is built.
- iPhones do not sync web apps in the background. Unsent holes upload only while the app is open.
- Supabase may pause a free project after about a week of low activity. The nightly job should prevent this, but it is not guaranteed.
