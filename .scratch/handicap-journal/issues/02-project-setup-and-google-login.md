# 02: Project setup and Google login

**Spec:** [Handicap Journal](../spec.md)

**What to build:** The project runs locally, and a golfer can sign in with Google and see their own name, returned by the backend.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Note:** The user must create the Supabase project and the Google login credentials. Give step-by-step instructions. `uv` was not found on the Git Bash path in an earlier session, so check PowerShell too.

- [x] The Python project lives in the backend folder with its own uv-managed virtual environment; the unused starter project at the root is gone
- [x] The React, TypeScript and Vite app lives in the frontend folder
- [x] Git ignores virtual environments, installed packages, build output and secret files; example settings files list every setting needed without real values
- [x] Signing in with Google through Supabase works, and the first sign-in creates a user record
- [x] The backend verifies the login token and rejects missing or invalid ones
- [x] Alembic creates the database tables, and tests run against a real Postgres database
- [x] The browser cannot read or write tables through Supabase directly (ADR 0001)
- [x] Frontend API types are generated from the backend's schema by one command
- [x] The README explains how to run and test both parts, and `CLAUDE.md` lists the commands later sessions need

## Comments

**2027-01-01, agent:** Built, and waiting for the user to create the Supabase project and Google login. The steps are in the README under "First-time setup".

- Checked: the full sign-in in desktop Chrome against a stand-in for Supabase's login service, with the real frontend, backend and a temporary Postgres database. This covered a refused sign-in, the first sign-in, a reload, the backend being down and signing out.
- Not checked: a real Google sign-in, and the migrations on a real Supabase database. To close the ticket, follow the README, sign in, see your own name, and tick the last box.
- A user's name is copied from Google at the first sign-in and then kept, even if it later changes in Google.
- The frontend uses TypeScript 5.9 instead of 7, because the type generator does not support 7 yet.
- `uv` is at `C:\Users\Admin\.local\bin` and on the user's PATH. Terminals opened before it was installed do not see it.
- `tests/test_database.py` looks at the database directly, which is outside the spec's three test seams. The browser lock-out cannot be seen through the API. Later tickets should not treat it as an example: it already covers tables they add.
- The lock-out covers tables, views and sequences, not database functions. A later migration that adds a function must lock it too.

**2027-01-01, agent:** Closed. The user completed the setup, signed in with Google on localhost and saw their own name. On the real Supabase database, both migrations are applied, the first sign-in created one user record, and no table is open to the browser's roles.
