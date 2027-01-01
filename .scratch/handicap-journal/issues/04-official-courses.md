# 04: Official Courses

**Spec:** [Handicap Journal](../spec.md)

**What to build:** An Admin adds and edits Official Courses, and every user can browse them.

**Blocked by:** 02 (Project setup and Google login), 21 (Visual style)

**Status:** resolved

- [x] The first Admin is set by a documented step, and an Admin can make other users Admins
- [x] An Admin can enter a name, 9 or 18 holes, pars, stroke indexes, and Tees with Course Rating and Slope Rating
- [x] Incomplete or impossible details are rejected with a clear message, such as a repeated stroke index
- [x] Courses are stored as numbered versions; until ticket 19, every edit updates the current version
- [x] All users can find and view Official Courses, but only Admins can add or edit them
- [x] The API permissions scenario is started, covering Official Courses and the appointing of Admins

## Comments

**2027-01-02, agent:** Built. Before the first push, apply the two new migrations to the live database (`docs/deployment.md`, "Release a change"). Then set the first Admin (README, "Make the first Admin").

- Checked: the API permissions scenario, and the whole flow in desktop Chrome at 360 x 600 against a temporary database and a stand-in login service. Not checked: a real phone, the live Supabase database, and the README's SQL there.
- Stroke indexes must be 1 to 18, or 1 to 9 on a 9-hole Course, each used once. Some 9-hole cards print odd numbers up to 17, which must be converted first.
- Limits chosen here, not in the requirements: names of up to 100 characters, par 3 to 6, and a Course Rating of 45 to 90 for 18 holes or 20 to 45 for 9. Slope Rating is 55 to 155, as in the World Handicap System.
- Editing keeps the record of every Tee that stays, so Scorecards can refer to it. A removed Tee is deleted, so ticket 06 must decide what happens to one that has been played.
- The API is the only place with the rules for Course details. It reports each problem by field, and the form shows it there. Problems between fields, such as a repeated stroke index, appear only once every single field is valid.
- Until ticket 05 adds Personal Courses, every row in `courses` is an Official Course.
- If two Admins edit the same Course at the same time, the last save wins and the first Admin is not told. Nothing can be traced until ticket 19 adds the edit history.
- An Official Course cannot be deleted, and no ticket covers it.
- `GLOSSARY.md` does not define Course Rating, Slope Rating or a Course's version, although the requirements and this code use them.
- An Admin cannot remove another Admin in the app. The README has the SQL for it.

**User decision, 2027-01-02:** Ratings depend only on the Tee and not on gender, so each Tee has one Course Rating and one Slope Rating. This replaces "which may differ by gender" in this ticket, and the requirements, technical plan and ticket 06 are updated to match.
