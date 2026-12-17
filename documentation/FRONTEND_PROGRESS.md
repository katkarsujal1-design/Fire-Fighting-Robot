# Frontend progress

Owner **@parthvichare20** ? Local base branch `frontend-dev` ? Working folder `frontend/`.

[Project board](https://github.com/users/katkarsujal1-design/projects/1) ? [Task tracker](TASK_TRACKER.md)

## Current handoff

- **Testing** [F01 #1](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/1), [F02 #2](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/2), [F03 #9](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/9), [F04 #12](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/12), [F06 #20](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/20), [F08 #15](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/15), [F09 #7](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/7), [F10 #19](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/19).
- **In Progress** [F05 #17](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/17), [F07 #13](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/13), [F11 #21](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/21), [F12 #25](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/25).
- **Done** Empty. The implementation is in the local workspace and GitHub `main` still contains the baseline.
- Local frontend lint and the proxied health endpoint passed during planning. [Development progress](DEVELOPMENT_PROGRESS.md) records an earlier Edge test of login, charts, theme switching, mobile navigation, and logout. That evidence does not cover sign-in as the second admin.
- Next recommended task [F11 #21](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/21). Reproduce the browser baseline, write down control and history regression checks, and pair with the backend owner to run the two-admin scenario after [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8).
- Joint implementation lead for [J05 #29](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/29) and [J06 #30](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/30). Review [J01 #6](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/6), [J02 #26](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/26), [J03 #27](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/27), [J04 #28](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/28).

For each handoff, record the task ID, branch, changed files, test evidence, review link, blockers, and next action.

## Collaboration baseline review

- Frontend lint and production build passed on Node.js 24.24.0. The isolated Edge smoke check passed for login, the dashboard chart, theme switching, mobile history navigation, and logout. The production build still reports dependency-level directive warnings.
- Review the [publication report](BASELINE_PUBLICATION.md) and [Windows setup for Parth](PARTH_WINDOWS_SETUP.md). Begin frontend work from the approved `frontend-dev` after it is published. Existing issue statuses are preserved.

## F03 simple login

- Local branch: `frontend/F03-simple-login`. Review `frontend/src/pages/Login.jsx` and `frontend/src/index.css`. The shared sign-in shows email and password with a visibility toggle. First-time account setup runs through the local backend `setup:account` command. The browser displays only the sign-in form.
- Frontend lint and production build passed. An Edge check with isolated PostgreSQL verified password visibility and successful sign-in. Review is pending.

## F05 movement pad

- Tracked owner @parthvichare20. Local branch `frontend/F03-simple-login`. Updated `frontend/src/index.css` to declare movement grid areas and columns separately. The layout fix is complete locally.
- `npm.cmd run lint` and `npm.cmd run build` passed. An isolated headless Edge layout check confirmed all five buttons were individually reachable in the expected positions. Full dashboard command acceptance and review are pending.
- Next step is to confirm the fix on the frontend task branch, then select Simulator → Robot control → Manual, press Forward, and verify `MOVEMENT · ACKNOWLEDGED`. [F05 #17](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/17)

## F05 manual pump confirmation

- Tracked owner @parthvichare20. Local branch `frontend/F03-simple-login`. Updated `frontend/src/App.jsx` and `frontend/src/hooks/useRobot.js` to display a notice when a manual simulator pump cycle ends.
- `npm.cmd run lint` and `npm.cmd run build` passed. Headless Edge with test Socket.IO updates confirmed that the notice appears on Command history and clears and returns across two cycles.
- Next step is to repeat the flow with the local simulator and review the change on the frontend task branch. [F05 #17](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/17)

## EMBER cinematic redesign

- Local handoff **Testing** for [F02 #2](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/2), followed by the presentation work in F03 #9, F04 #12, F05 #17, F06 #20, F07 #13, F08 #15 and verification under F11 #21. Frontend owner @parthvichare20 and reviewer @katkarsujal1-design. The issue and branch refs were verified. Live Project #1 status was unavailable. This entry is the local issue update for review.
- Branch `feat/ember-cinematic-ui` in the sibling worktree at `C:\Users\sujal\Fire-Fighting-Robot-EMBER`, based on the confirmed `origin/frontend-dev` commit `d49582383fe0fe69e2a9840cb5443d9088a31d5b`. The original checkout retains its unpublished work. This redesign carries over the local password-visibility toggle and simulator pump completion notice while retaining the published invitation registration flow.
- Files changed include `frontend/index.html`, `frontend/src/App.jsx`, `frontend/src/index.css`, `frontend/src/components/{Cinematic,Telemetry,Trend}.jsx`, `frontend/src/pages/{Controls,History,Login}.jsx`, `frontend/src/hooks/useRobot.js`, `frontend/src/services/api.js` and `frontend/public/ember/`. Changes in the API service are limited to formatting and displaying IST timestamps. The robot hook carries forward the simulator notice and keeps the REST transport capability when a newer socket status arrives before the initial request finishes.
- The approved film and 12 reference PNGs informed the shell, page layouts and motion. All 100 supplied Blender renders are encoded at 690 × 529 in transparent WebP. The complete sequence is 2.97 MB compared with 63.8 MB for the supplied PNGs. A poster loads first. Frame loading follows the requested arc with a bounded cache and pauses offscreen, in background tabs and with reduced motion. The exact supplied fonts and their licenses are under `frontend/public/ember/fonts/`.
- `npm.cmd --prefix frontend run lint` and `npm.cmd --prefix frontend run build` passed. The build retains the baseline dependency directive warnings. The existing database, API and Socket.IO integration suite passed against a disposable PostgreSQL instance using its simulator with physical transport disabled.
- The production Edge sweep verified all nine authenticated views at 360, 390, 430 and 768 px with screenshots at 390, 1280 and 1440 px. It exercised invited registration, admin and viewer sign-in, protected routes, keyboard focus, navigation without a duplicate socket, theme persistence, simulator movement, servo submission, pump completion, emergency stop and reset, live alerts, date filtering, pagination, CSV export and offline telemetry. The automated run observed robot command requests scoped to `sim-001`.
- The legacy Edge smoke script still expects an `h1` of `Dashboard` after login, which passed on the baseline and times out on the approved `Overview` heading. The separate EMBER browser sweep verifies that the renamed page loads the real chart. Second-admin provisioning remains tracked in B04 #8, so the isolated run used one administrator and one viewer.
- Remaining visual differences include live simulator timestamps and sensor traces, explicit date and account data, and the controls retained around the cinematic views. The incident scene opens inside the workspace, and the credits scene is part of About project. Mobile layouts fit those functions into scrollable panels.
- Next step for @parthvichare20 is to review the sibling worktree and screenshot evidence. Coordinate any legacy browser assertion updates with the owner of the backend test location under F11 #21. Review and merge links are pending.
- Local screenshot gallery and comparison sheets are in `C:\Users\sujal\Fire-Fighting-Robot-EMBER-review\index.html`.

## EMBER follow-up — turntable and username sign-in

- Owners @parthvichare20 for F03 #9 and the presentation, and @katkarsujal1-design for B04 #8 and the shared authentication contract. Local branch `feat/ember-cinematic-ui`. Changes are in `Cinematic.jsx`, the EMBER stylesheet and robot assets, `Login.jsx`, `backend/routes/auth.js` and the API contract.
- The robot now uses 100 native 900 × 690 transparent WebP renders at higher quality (7.53 MB total). A bounded bitmap buffer advances through adjacent frames and pauses for late decodes. Edge drew 54 frames in 2.3 seconds, with a longest interval of 69 ms during the measured preview. The source render still sets the detail available in the close-up.
- Sign in accepts username and password. Registration collects username, email, password, and confirmation before the existing invitation step. The login endpoint accepts either username or email and returns the same user metadata and roles. The existing database schema and records need no migration.
- Frontend lint and build passed. The isolated Edge check covered mismatched passwords, invited registration, username sign-in, legacy email sign-in, account metadata, viewer permissions, settings, live chart, responsive layouts, and reduced motion. The backend integration suite passed against the isolated PostgreSQL instance.
- For a local preview, restart the backend from the EMBER worktree using the original configured `backend/.env` via `DOTENV_CONFIG_PATH`, then refresh the running frontend. The original checkout retains its own source files and private settings. Review is pending.
- The full isolated Edge regression also passed for all nine routes at 360, 390, 430 and 768 px, including simulator commands, emergency stop and reset, alerts, filtering, CSV export, and offline telemetry.

## Temporary local registration

- Follow-up for F03 #9 and B04 #8 on `feat/ember-cinematic-ui`. The form submits username, email, and the confirmed password in one step. Frontend owner @parthvichare20 and backend owner @katkarsujal1-design.
- Use `ALLOW_LOCAL_REGISTRATION=true` for this local preview. In this mode the backend listens on IPv4 loopback and accepts token-free registration for viewers. The first admin can still be provisioned through the existing bootstrap API after a viewer has registered. Production still requires bootstrap authorization.
- Changed `frontend/src/pages/Login.jsx`, `backend/config.js`, `backend/server.js`, `backend/routes/auth.js`, and the API contract. Frontend lint and production build passed. The isolated Edge check verified the four-field form, password confirmation, registration without a token, viewer permissions, origin checks, and first-admin bootstrap.
- Next step is to restart the local EMBER backend with the flag and review the registration flow. Remove the flag when the temporary local mode is no longer needed.
- The backend integration suite passed with the flag disabled, and the production configuration ignored the flag.

## Browser fire siren

- Follow-up for F07 #13 on `feat/ember-cinematic-ui`. Owner @parthvichare20. Updated `App.jsx`, `index.css`, and `hooks/useFireSiren.js`. A simulated fire-engine wail follows the active live flame alert. Operators can mute or enable it in the alert or account menu. Browser audio unlocks on the first click or keypress.
- Frontend lint and production build passed. An isolated Edge simulator test measured audio output, verified mute and resume, stop on clear or offline status, continuity across navigation, a second incident, and the 390 px layout. Browser audio uses existing telemetry and issues no robot commands. Review the audio and alert controls on the EMBER branch.
