# Deployment and backups

The frontend and the backend are two Vercel projects built from one private GitHub repository. Both
redeploy on every push to `master`. The database and Google login are the Supabase project from the
[README](../README.md). The backend and the database are both in Singapore.

- [Release a change](#release-a-change)
- [Restore a backup](#restore-a-backup)
- [First-time setup](#first-time-setup)
- [Free plan limits](#free-plan-limits)

## Release a change

If the change includes a new file in `backend/migrations/versions/`, apply it to the live database
**before** pushing. `backend/.env` points at the live database:

```
cd backend
uv run alembic upgrade head
```

Then push. Vercel deploys in a minute or two. A phone keeps its copy of the app, so that it opens
without signal. It downloads the new version in the background, and uses it after the app has been
closed completely and opened again. Reloading the page is not enough.

So the backend must keep working with the previous version of the app.

The old version of the app keeps running against the changed database until the deploy finishes. So
add tables and columns first, and remove or rename them only in a later release, once nothing uses
them.

## Restore a backup

Backups are on GitHub under **Actions**, **Nightly backup**. Each run keeps its file for 30 days.
They hold the app's tables and the link between each golfer and their Google account.

A backup can only be restored into an empty Supabase database. The script refuses a database that
already has the app's tables, and changes nothing in it.

1. Open a run, download **golf-journal-backup** and extract it in your Downloads folder. Inside is
   `golf-journal.tar.gpg`.
2. Create a new Supabase project by following
   [step 1 of the README](../README.md#1-create-the-supabase-project). Copy its **Session pooler**
   connection string, with the password filled in.
3. Open Git Bash in this repository and run the lines below. The first needs the folder of your own
   PostgreSQL version, which must be 17 or newer. Nothing shows while you paste the two secrets.

   ```
   export PATH="/c/Program Files/PostgreSQL/18/bin:$HOME/.local/bin:$PATH"
   read -rsp 'Connection string of the NEW database: ' DATABASE_URL && export DATABASE_URL
   read -rsp 'Backup passphrase: ' BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE
   bash backup/restore.sh ~/Downloads/golf-journal-backup/golf-journal.tar.gpg
   ```

   It ends with `Restored.` If it fails, no data was restored and you can run it again, unless the
   message says otherwise.
4. In the new project's Table Editor, check that the tables hold what you expect.
5. Close the Git Bash window. Until then, commands in it use the new database instead of the one in
   `backend/.env`.

If this was only a practice run, delete the new project and stop here. To move the live app to it:

1. Follow [step 2 of the README](../README.md#2-create-the-google-login) for the new project. Keep
   the same Google client and add the new callback URL to it.
2. Put the new values in `backend/.env` and `frontend/.env`.
3. Repeat [step 4](#4-allow-sign-in-from-the-live-address) below, and update the variables from
   steps 2, 3 and 5. Then redeploy both Vercel projects.

Golfers sign in with Google as before and find their own data.

## First-time setup

### 1. Put the repository on GitHub

1. Create a repository at [github.com/new](https://github.com/new). Choose **Private** and add no
   files. Backups contain golfers' emails, and anyone can download the files of a public repository.
   The backup job stops if the repository is ever made public, but the files it already stored would
   be exposed, so delete those runs first.
2. In this folder, run these with your own address:

   ```
   git remote add origin https://github.com/YOUR-NAME/golf-journal.git
   git push -u origin master
   ```
3. Check that the email in `git config user.email` is listed in your
   [GitHub email settings](https://github.com/settings/emails). Vercel's free plan only deploys
   commits it can match to you.

### 2. Deploy the backend

1. Sign up at [vercel.com](https://vercel.com/signup) with GitHub, on the **Hobby** plan.
2. Open [vercel.com/new](https://vercel.com/new), give Vercel access to this repository only, and
   import it.
3. Name the project, for example `golf-journal-api`. Set **Root Directory** to `backend`. The preset
   should be **FastAPI**.
4. Add these environment variables for **Production** only, so that test deployments cannot reach the
   live data:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | The **Transaction pooler** connection string from Supabase's **Connect** button, with your password filled in as in `backend/.env`. Its port is `6543`. |
   | `SUPABASE_URL` | Same as in `backend/.env` |
   | `FRONTEND_ORIGIN` | `http://localhost:5173` for now |

5. Deploy, and note the address, such as `https://golf-journal-api.vercel.app`. Opening it with `/me`
   at the end must show `{"detail":"Sign in to continue"}`.
6. In the deployment's details, check that the function's region is **Singapore (sin1)**.

### 3. Deploy the frontend

1. Import the same repository again at [vercel.com/new](https://vercel.com/new). Name it, for example,
   `golf-journal`, and set **Root Directory** to `frontend`. The preset should be **Vite**.
2. Add these environment variables for **Production** only:

   | Variable | Value |
   |---|---|
   | `VITE_API_URL` | The backend's address from step 2, without `/` at the end |
   | `VITE_SUPABASE_URL` | Same as in `frontend/.env` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Same as in `frontend/.env` |

3. Deploy, and note the address. This is the one to give to friends.
4. In the backend project, open **Settings**, **Environment Variables**, and change `FRONTEND_ORIGIN`
   to the frontend's address. Then open **Deployments** and redeploy the latest one. Variables only
   take effect in a new deployment.

### 4. Allow sign-in from the live address

1. In Supabase's [URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration),
   set the **Site URL** to the frontend's address. Add both the frontend's address and
   `http://localhost:5173` to **Redirect URLs**, so that sign-in works live and on your computer.
2. In [Google Auth Platform](https://console.cloud.google.com/auth/audience), open **Audience** and
   choose **Publish app**. Until then only test users can sign in.
3. Open the frontend's address on your phone, sign in and check that you see your name. Then ask a
   friend to do the same.
4. [Make yourself the first Admin](../README.md#make-the-first-admin), if you have not done so.

### 5. Turn on backups

1. Make a long random passphrase in your password manager and keep it there. **Without it, no backup
   can be opened.** GitHub will not show it again.
2. In the GitHub repository, open **Settings**, **Secrets and variables**, **Actions**, and add two
   repository secrets:

   | Secret | Value |
   |---|---|
   | `BACKUP_DATABASE_URL` | The **Session pooler** connection string, the same as `DATABASE_URL` in `backend/.env`. Its port is `5432`. The transaction pooler does not suit backups. |
   | `BACKUP_PASSPHRASE` | The passphrase |

3. Open **Actions**, **Nightly backup**, **Run workflow**. It must finish green, with a
   **golf-journal-backup** file at the bottom of the run's page.

4. Do one practice run of [Restore a backup](#restore-a-backup) with that file. This proves that the
   passphrase on GitHub is the one you saved, and that a new Supabase project accepts the backup.
   Supabase's free plan allows two active projects, so there is room for it.

It then runs every night at about 02:17 Singapore time. GitHub emails you if it fails.

## Free plan limits

Checked on 2027-01-02. None of these charge you without a payment method: they stop working instead.

| Service | Free each month | What the app uses |
|---|---|---|
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | 1 million API calls, 100 GB of traffic, 4 hours of processor time | A small part, for a group of friends |
| [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | $12 of running time and 500 MB of stored files | About $0.20 of running time. 30 backups fit while each is under 16 MB; the first was under 1 MB. |
| [Supabase Free](https://supabase.com/pricing) | 500 MB database | Under 1 MB of app data so far |

Supabase may pause a free project after about a week without activity. The nightly backup should
prevent that. If it is paused anyway, restore it from the Supabase dashboard.
