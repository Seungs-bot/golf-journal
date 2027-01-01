# Golf Journal

A companion for a golfer's improvement. The first part is the Handicap Journal, described in
[docs/handicap-journal-requirements.md](docs/handicap-journal-requirements.md).

- `frontend/`: the web app (React, TypeScript, Vite)
- `backend/`: the API (FastAPI, SQLAlchemy, Alembic, Postgres)

The browser uses Supabase only to sign in. All data goes through the API
([ADR 0001](docs/adr/0001-all-data-through-fastapi.md)).

This page covers running the app on your own computer. For the live app and its backups, see
[docs/deployment.md](docs/deployment.md).

## What you need

- [uv](https://docs.astral.sh/uv/), which manages Python and the backend's virtual environment
- Node.js 24
- PostgreSQL installed on your computer, for the tests only. They start their own temporary
  server, so you need no password and your own databases are not touched.
- Google Chrome, for the browser test only

If `uv` is not found, close every terminal and editor window and open them again.

## First-time setup

### 1. Create the Supabase project

1. Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and create a project on the
   free plan. Choose the region **Southeast Asia (Singapore)**. Save the database password.
2. Open [the Data API page](https://supabase.com/dashboard/project/_/integrations/data_api/overview)
   and turn off **Enable Data API**. The app never uses it. The database also blocks it, so this is
   a second lock.
3. Open [the JWT signing keys page](https://supabase.com/dashboard/project/_/settings/jwt). The
   current key must be **ECC (P-256)** or RSA. If it is a legacy HS256 secret, choose
   **Migrate JWT secret**, then **Rotate keys**. The API rejects every sign-in until this is done.
4. Open [URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration) and set
   the **Site URL** to `http://localhost:5173`.

### 2. Create the Google login

1. In Supabase, open
   [the Google provider page](https://supabase.com/dashboard/project/_/auth/providers?provider=Google)
   and copy the callback URL. Leave this page open.
2. Create a project at [console.cloud.google.com](https://console.cloud.google.com), then open
   [Google Auth Platform](https://console.cloud.google.com/auth/overview) and fill in the app name
   and your email. Choose **External** as the audience.
3. Under **Audience**, add your own Google account as a test user. Only test users can sign in until
   the app is published.
4. Under **Data Access**, add the scopes `openid`, `.../auth/userinfo.email` and
   `.../auth/userinfo.profile`.
5. Under **Clients**, create a client of type **Web application**:
   - Authorised JavaScript origin: `http://localhost:5173`
   - Authorised redirect URI: the callback URL from step 1
6. Copy the client ID and client secret into the Supabase page, turn the Google provider on and save.
7. In Supabase's list of sign-in providers, turn **Email** off, so that Google is the only way in.

### 3. Fill in the settings

Copy `backend/.env.example` to `backend/.env`, and `frontend/.env.example` to `frontend/.env`. Git
ignores both copies. The values come from the **Connect** button at the top of the Supabase project:

| Setting | Value |
|---|---|
| `DATABASE_URL` | The **Session pooler** connection string. Replace all of `[YOUR-PASSWORD]` with your database password, leaving no square brackets. Replace special characters in the password with their [percent codes](https://developer.mozilla.org/en-US/docs/Glossary/Percent-encoding), such as `%40` for `@`. |
| `SUPABASE_URL`, `VITE_SUPABASE_URL` | The project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The publishable key, starting with `sb_publishable_` |

Leave the other settings as they are.

### 4. Install and create the tables

```
cd backend
uv sync
uv run alembic upgrade head

cd ../frontend
npm install
```

## Run

Use two terminals, then open <http://localhost:5173>.

```
cd backend
uv run uvicorn golf_journal.main:app --reload
```

```
cd frontend
npm run dev
```

Sample screens that show the app's look, without signing in, are at <http://localhost:5173/samples>.
To see them on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address
it prints, followed by `/samples`. Signing in does not work from that address.

## Make the first Admin

Admins add and edit the Official Courses. The first one is set in the database, once:

1. Sign in to the app with the Google account that should be the Admin.
2. Open Supabase's [SQL Editor](https://supabase.com/dashboard/project/_/sql/new) and run this with
   that account's email, in lower case:

   ```sql
   update public.users set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com')
   returning name, is_admin;
   ```

   It must show one row, with your name. No row means that nobody has signed in with that email yet.
3. Reload the app. The home screen now shows **Admins**, where you can make other users Admins.

To take the role away from someone, run the same lines with their email and `is_admin = false`.

## Test

All tests, and the backend type check. One test builds the frontend and plays a Round in Chrome, so
run `npm install` in `frontend/` first:

```
cd backend
uv run pytest
uv run mypy
```

Frontend type check, build and lint:

```
cd frontend
npm run build
npm run lint
```

## Change the API or the database

- After changing an endpoint, run `npm run generate-api` in `frontend/` to update its types.
- After changing `backend/src/golf_journal/models.py`, run
  `uv run alembic revision --autogenerate -m "what changed"` in `backend/`, check the new file in
  `migrations/versions/`, then run `uv run alembic upgrade head`. This
  changes the live database, so read [Release a change](docs/deployment.md#release-a-change) first.
