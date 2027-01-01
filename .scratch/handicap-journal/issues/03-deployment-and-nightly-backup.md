# 03: Deployment and nightly backup

**Spec:** [Handicap Journal](../spec.md)

**What to build:** The app is live at a web address friends can open and sign in to, and its data is backed up every night.

**Blocked by:** 02 (Project setup and Google login)

**Status:** ready-for-agent

**Note:** The user must set up the GitHub repository, the Vercel account and the secrets. Confirm that the repository is private before any backup runs.

- [ ] Frontend and backend are deployed as two Vercel projects from the one repository
- [ ] Backend and database run in Singapore, and the backend uses Supabase's connection pooler
- [ ] Google login works on the live address
- [ ] Database changes are applied to the live database by a documented step
- [ ] A nightly GitHub Actions job in a private repository stores an encrypted database dump
- [ ] A backup has been restored into an empty database once, and the steps are documented
- [ ] Everything fits the free plans
