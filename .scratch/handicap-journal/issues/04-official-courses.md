# 04: Official Courses

**Spec:** [Handicap Journal](../spec.md)

**What to build:** An Admin adds and edits Official Courses, and every user can browse them.

**Blocked by:** 02 (Project setup and Google login), 21 (Visual style)

**Status:** ready-for-agent

- [ ] The first Admin is set by a documented step, and an Admin can make other users Admins
- [ ] An Admin can enter a name, 9 or 18 holes, pars, stroke indexes, and Tees with Course Rating and Slope Rating, which may differ by gender
- [ ] Incomplete or impossible details are rejected with a clear message, such as a repeated stroke index
- [ ] Courses are stored as numbered versions; until ticket 19, every edit updates the current version
- [ ] All users can find and view Official Courses, but only Admins can add or edit them
- [ ] The API permissions scenario is started, covering Official Courses and the appointing of Admins
