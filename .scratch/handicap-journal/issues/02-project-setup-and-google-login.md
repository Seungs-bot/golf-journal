# 02: Project setup and Google login

**Spec:** [Handicap Journal](../spec.md)

**What to build:** The project runs locally, and a golfer can sign in with Google and see their own name, returned by the backend.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Note:** The user must create the Supabase project and the Google login credentials. Give step-by-step instructions. `uv` was not found on the Git Bash path in an earlier session, so check PowerShell too.

- [ ] The Python project lives in the backend folder with its own uv-managed virtual environment; the unused starter project at the root is gone
- [ ] The React, TypeScript and Vite app lives in the frontend folder
- [ ] Git ignores virtual environments, installed packages, build output and secret files; example settings files list every setting needed without real values
- [ ] Signing in with Google through Supabase works, and the first sign-in creates a user record
- [ ] The backend verifies the login token and rejects missing or invalid ones
- [ ] Alembic creates the database tables, and tests run against a real Postgres database
- [ ] The browser cannot read or write tables through Supabase directly (ADR 0001)
- [ ] Frontend API types are generated from the backend's schema by one command
- [ ] The README explains how to run and test both parts, and `CLAUDE.md` lists the commands later sessions need
