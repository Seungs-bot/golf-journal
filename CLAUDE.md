## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles, recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Commands

If `uv` is not found, use `~/.local/bin/uv`.

In `backend/`:

- `uv run pytest` runs all tests, against a temporary Postgres server it starts itself. Add a file path for one file. `tests/test_browser.py` builds the frontend and plays a Round in Chrome.
- `uv run mypy` checks types.
- `uv run alembic revision --autogenerate -m "..."` writes a migration after a change to `models.py`. Tests fail if the two disagree.
- `uv run alembic upgrade head` applies migrations to the database in `backend/.env`, which is the live Supabase database. Run it before pushing a new migration: see `docs/deployment.md`.
- `uv run uvicorn golf_journal.main:app --reload` serves the API on port 8000.

In `frontend/`:

- `npm run generate-api` rewrites `src/api/schema.d.ts` from the backend. Run it after any endpoint change.
- `npm run typecheck`, `npm run lint` and `npm run build` check the code.
- `npm run dev` serves the app on port 5173, and sample screens of every shared component at `/samples`.

## Visual style

Build every screen from the shared components in `frontend/src/ui/`, and extend them there instead of styling a screen on its own.

- `theme.css`: the one place for colours, text sizes, spacing and shape. Only the drawn clubs and one-off component dimensions are set elsewhere.
- `layout.tsx`: pages, cards, lists and tables. `forms.tsx`: buttons, fields and errors. `LoadStatus.tsx`: loading, and trying again. `ConfirmPage.tsx`: asking before something that matters. `entry.tsx`: the recording screen and its groups of club, Stroke Result, putting and stroke count keys. `places.ts`: the name, photo and colour of each Stroke Result and starting position.
- New components go in `frontend/src/samples/Samples.tsx` too. Check them at 360 x 600. Text on a photo needs a contrast of 7:1, for reading in sunlight.
- New photos must allow use without credit, and are listed in `photos/SOURCES.md`.
