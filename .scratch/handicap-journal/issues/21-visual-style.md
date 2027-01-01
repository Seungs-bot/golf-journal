# 21: Visual style

**Spec:** [Handicap Journal](../spec.md)

**What to build:** One look for the whole app, set once as shared styles and components that every later screen uses. The sample screen is layout A, chosen in ticket 01.

**Blocked by:** 02 (Project setup and Google login)

**Status:** ready-for-agent

**Note:** Do this before ticket 04, despite its number. The user must choose the look on a phone before this ticket can close.

- [ ] The user has compared two or three different looks on the layout A stroke and putting screens, and their choice and reasons are recorded under `## Comments`
- [ ] Colours, type, spacing and button styles are defined in one place in the frontend
- [ ] Shared components cover what the next tickets need: buttons, form fields with error messages, lists, page headers, and the club, Stroke Result and putting buttons
- [ ] Text and buttons are readable in sunlight and large enough to tap with one thumb, and the stroke screen fits a 360 x 600 screen without scrolling
- [ ] Each Stroke Result has its own colour and a text label, so colour is never the only cue
- [ ] The sign-in screen from ticket 02 uses the chosen look
- [ ] `CLAUDE.md` tells later sessions where the shared styles and components are and to use them

Recording Strokes stays in ticket 07. The sample screens here show the look and record nothing.
