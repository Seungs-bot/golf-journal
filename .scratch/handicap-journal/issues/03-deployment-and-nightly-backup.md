# 03: Deployment and nightly backup

**Spec:** [Handicap Journal](../spec.md)

**What to build:** The app is live at a web address friends can open and sign in to, and its data is backed up every night.

**Blocked by:** 02 (Project setup and Google login)

**Status:** ready-for-human

**Note:** The user must set up the GitHub repository, the Vercel account and the secrets. Confirm that the repository is private before any backup runs.

- [x] Frontend and backend are deployed as two Vercel projects from the one repository
- [x] Backend and database run in Singapore, and the backend uses Supabase's connection pooler
- [x] Google login works on the live address
- [x] Database changes are applied to the live database by a documented step
- [ ] A nightly GitHub Actions job in a private repository stores an encrypted database dump
- [x] A backup has been restored into an empty database once, and the steps are documented
- [x] Everything fits the free plans

## Comments

**2027-01-02, agent:** Built, and waiting for the user to create the GitHub repository and the Vercel projects. The steps are in `docs/deployment.md` under "First-time setup". Tick the remaining boxes as each step is confirmed.

- Checked: a backup of the live database was restored into an empty local Postgres 18 database with a copy of Supabase's login tables. The one user's record and Google identity matched, and the browser's roles could not read the table. A second restore into the same database was refused.
- Not checked: the workflow on GitHub, the Vercel builds, and a restore into a new Supabase project. Vercel's build command does not run on this Windows computer. Its source shows that the entrypoint must include `src`, and the API starts that way when installed as Vercel installs it.
- The backend turns prepared statements off. Against the live transaction pooler, they failed with `DuplicatePreparedStatement` as soon as clients shared a connection. No automated test covers this, because the tests have no pooler.
- Backups include `auth.users` and `auth.identities`. User ids come from Supabase, so without these a golfer signing in to a restored database would get a new id and lose their history.
- A `pg_dump` older than the live database's exact version (17.12) writes backups that cannot be restored. The job uses the newest `postgres:17` image each night.

**2027-01-02, user:** Everything is done except the nightly backup, which is left off on purpose for now.

**2027-01-02, agent:** Ticked the other boxes on the user's word, without checking the live site. To turn the backup on, follow "5. Turn on backups" in `docs/deployment.md`. Until then, lost data cannot be restored, and nothing stops Supabase pausing the project after about a week without activity.
