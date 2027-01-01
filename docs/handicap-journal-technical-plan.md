# Handicap Journal: technical plan

Status: confirmed 2027-01-01. Implements the [functional requirements](handicap-journal-requirements.md), using terms from [GLOSSARY.md](../GLOSSARY.md). Reasons for the less obvious choices are in [adr/](adr/).

## Stack and hosting

Target cost: $0 a month, with a ceiling of SGD 10-20.

| Part | Choice |
|---|---|
| Frontend | React, TypeScript and Vite, installable as a PWA, on Vercel |
| Phone storage | IndexedDB |
| Backend | FastAPI, SQLAlchemy and Alembic, on Vercel |
| Database and login | Supabase free plan: Postgres and Google login |
| Region | Singapore for backend and database |
| Backup | Nightly GitHub Actions job in a private repository, producing an encrypted database dump |

- One repository with `frontend/` and `backend/`, deployed as two Vercel projects.
- TypeScript types are generated from FastAPI's schema.
- The browser uses Supabase only to sign in. FastAPI checks the login token on every request and makes all permission decisions.
- The backend connects through Supabase's connection pooler, because Vercel opens many short-lived connections.
- The nightly job should also stop Supabase pausing the project. This is not guaranteed; a paused project can be restored from its dashboard.

## Data model

| Table | Holds |
|---|---|
| `users` | Name, admin flag, Self-declared Handicap, saved Club Set |
| `courses` | Official or personal, owner, shared flag, deleted flag |
| `course_versions` | Numbered versions of a Course: name and hole count |
| `course_holes` | Par and stroke index for each hole in a version |
| `tees` | Tees in a version, each with one Course Rating and Slope Rating |
| `course_edits` | Who changed what, when, and the old values |
| `rounds` | Course version, date, holes to be played (18, front 9 or back 9), creator, join link |
| `scorecards` | Round, user or Guest name, who added them, Tee, Club Set for this Round, Recorder, takeover number, claim link, finished time |
| `scorecard_holes` | Stroke count, whether the hole is complete, First Putt Distance, number of putts, revision number |
| `strokes` | Order, club, starting position, Stroke Result, Penalty Strokes, whether the forward drop was taken |
| `hole_conflicts` | Late offline holes that differ from the current version, until the Player has seen them |

- A Course Change creates a version. A Course Correction edits the existing version and writes to `course_edits`.
- A Scorecard's Tee decides which Course version it is scored against. This lets one Player move their Scorecard to the official version without moving the whole Round.
- Statistics and handicaps are never stored.

## Recording and sync

1. Every tap saves to the phone first.
2. When a hole changes, the phone queues the whole hole with a revision number and the Scorecard's takeover number.
3. The server ignores a revision it already has, so resending is safe. Each hole also says which saved revision it was based on. If another phone saved a newer one meanwhile, that one stays, and the app says so and can bring its own version back.
4. A takeover raises the takeover number. Holes arriving with an older number fill empty holes only. Differences go to `hole_conflicts`.
5. The queue is sent when signal returns or the app opens, and every 30 seconds while something is unsent. Unsent holes show "not synced yet". Finishing is sent after the last hole.
6. While a Round is open, other phones fetch its Scorecards about every 15 seconds.

A Guest must sign in and claim their Scorecard before recording it on their own phone. Otherwise the person who added them records it.

## Calculations

Statistics and handicaps are plain Python functions that take Scorecards and return results, with no database access.

Handicap steps, run separately for the Verified and Personal Handicap:

1. Take eligible finished Scorecards in date order.
2. Limit each hole to par + 2 + the handicap strokes received there. With no handicap yet, including no Self-declared Handicap, the limit is par + 5.
3. Calculate `(113 / Slope Rating) x (limited score - Course Rating)`.
4. Add consecutive pairs of 9-hole results to make one 18-hole result. An unpaired one waits.
5. Average the best 8 of the last 20. With 3 to 19 results, use the smaller official WHS table.
6. Limit the result to 54.

The WHS table and rounding rules will be checked against the published rules when this stage is built.

## Testing

A small number of dense tests, each covering a lot of ground. No tests that only restate the code.

- **Handicap**: a full history worked out by hand, covering 9-hole pairs, limited holes, both handicaps and a Course Correction.
- **Statistics**: a few realistic Scorecards that together exercise every Wasted Stroke rule and all six areas.
- **Sync**: one scenario through the API and a real Postgres database, covering offline holes, resends, a takeover and a late conflict.
- **Permissions**: one scenario checking who can read and edit Scorecards and Courses.
- **Browser**: one test that plays a Round, including losing signal.

## Build order

0. Throwaway prototype of the stroke and putting screens, tried on a phone
1. Google login, Courses and a solo Round with full stroke entry
2. Offline recording
3. Post-round statistics and trends
4. Both handicaps
5. Group Rounds: joining, Guests, live Scorecards and takeovers
6. Copying Personal Courses to the official list, and Course edit history

Stage 1 includes Course versions, and stage 2 includes revision numbers, so later stages do not need to restructure saved data.
