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

- `uv run pytest` runs all tests, against a temporary Postgres server it starts itself. Add a file path for one file.
- `uv run mypy` checks types.
- `uv run alembic revision --autogenerate -m "..."` writes a migration after a change to `models.py`. Tests fail if the two disagree.
- `uv run alembic upgrade head` applies migrations to the database in `backend/.env`, which is the user's real Supabase database.
- `uv run uvicorn golf_journal.main:app --reload` serves the API on port 8000.

In `frontend/`:

- `npm run generate-api` rewrites `src/api/schema.d.ts` from the backend. Run it after any endpoint change.
- `npm run typecheck`, `npm run lint` and `npm run build` check the code.
- `npm run dev` serves the app on port 5173.
