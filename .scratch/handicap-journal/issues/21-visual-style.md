# 21: Visual style

**Spec:** [Handicap Journal](../spec.md)

**What to build:** One look for the whole app, set once as shared styles and components that every later screen uses. The sample screen is layout A, chosen in ticket 01.

**Blocked by:** 02 (Project setup and Google login)

**Status:** resolved

**Note:** Do this before ticket 04, despite its number. The user must choose the look on a phone before this ticket can close.

- [x] The user has compared two or three different looks on the layout A stroke and putting screens, and their choice and reasons are recorded under `## Comments`
- [x] Colours, type, spacing and button styles are defined in one place in the frontend
- [x] Shared components cover what the next tickets need: buttons, form fields with error messages, lists, page headers, and the club, Stroke Result and putting buttons
- [x] Text and buttons are readable in sunlight and large enough to tap with one thumb, and the stroke screen fits a 360 x 600 screen without scrolling
- [x] Each Stroke Result has its own colour and a text label, so colour is never the only cue
- [x] The sign-in screen from ticket 02 uses the chosen look
- [x] `CLAUDE.md` tells later sessions where the shared styles and components are and to use them

Recording Strokes stays in ticket 07. The sample screens here show the look and record nothing.

## Comments

**2027-01-01, agent:** Three looks are built and waiting for the user to compare them on a phone. Nothing in `frontend/` has changed yet; the shared styles and components follow once a look is chosen.

- Open it: https://claude.ai/artifact/3uYo9rmEsb16qgw7s5r9nE (private to the user, so the phone must be signed in to the same Claude account)
- Code: branch `prototype/visual-style`, `prototypes/visual-style/index.html`. Not for merging.
- The looks: 1 Yardage book (white, ruled table, square, full course colours), 2 Course sign (white, heavy outlines, colour as a strip above black text), 3 Clubhouse (dark green, rounded raised keys, yellow main button).
- Each look shows the same five screens: stroke, putting, a list, a form with an error, and sign-in. The arrangement is layout A throughout.
- Checked so far: in desktop Chrome, every screen fits 360 x 600 without scrolling and every button is at least 44 px each way. Not checked on a real phone or in sunlight.

**Round 1 verdict (user, 2027-01-01):** None of the three. Too minimalist. The look should be:

- modern and professional, with a golf course feel
- club buttons with the club's icon or photo in the background
- "Where did it finish?" buttons with a background photo of what each place looks like, such as fairway, rough, bunker and hazard

**2027-01-01, agent:** Round 2 is at the same link and on the same branch, with three new looks that all follow that direction. Round 1 is in the branch history.

- The looks: 1 Dawn (course photo behind the whole screen, white keys, lime highlight), 2 Tour (photo header, light mown-stripe ground, solid colour label under each photo), 3 Turf (sunlit course photo, dark keys, gold highlight).
- The clubs are drawn, one picture per type of club, because free club photos show brands and do not match each other. Photos come from Pexels and Unsplash, whose licences allow use in the app without credit. Sources: `prototypes/visual-style/PHOTOS.md` on the branch.
- Checked so far, in desktop Chrome: every screen fits 360 x 600 without scrolling and every button is at least 44 px each way. Not checked on a real phone or in sunlight.

**Round 2 verdict (user, 2027-01-01):** Dawn, "for now". The user gave no reasons beyond the round 1 direction above, so the look may still change. It is kept in `frontend/src/ui/`, mostly as values in `theme.css`.

**2027-01-01, agent:** Dawn is built into the app, including the sign-in screen. The sample stroke, putting, list and form screens are at `/samples` under `npm run dev`, and are left out of builds.

- Changed from the prototype: the photo behind the screens is darker, so that all text on it has a contrast of at least 7:1. Stroke Results stay disabled until a club is chosen. "Ball on" is a button again, and there is room beside the trail for the forward drop, as ticket 01 decided.
- Checked in desktop Chrome: the stroke and putting screens fit 360 x 600 without scrolling, and every button is at least 44 px each way. Also checked: a refused sign-in, and the signed-in page with a made-up session.
- To close the ticket, look at it on a phone outdoors and tick the sunlight box. The README explains how to open the samples on a phone.

**2027-01-02, agent:** Closed. The user accepted the look ("this is fine") after being asked to check it on a phone outdoors. They did not say which device they used.
