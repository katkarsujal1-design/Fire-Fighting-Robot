# Decision log

| Date | Decision | Reason or follow-up |
| --- | --- | --- |
| 2026-12-13 | Use the existing GitHub repository and [Project #1](https://github.com/users/katkarsujal1-design/projects/1) as the shared coordination system. | Preserve the agreed repository and board. |
| 2026-12-13 | Assign `frontend/` to @parthvichare20 and `backend/` plus database and IoT to @katkarsujal1-design. Assign both developers to joint tasks with one lead each. | [Task tracker](TASK_TRACKER.md) records the lead and dependencies. |
| 2026-12-13 | Use one common login and shared dashboard with two individual admin identities. | Verify the second identity in [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8) and [F03 #9](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/9). |
| 2026-12-13 | Close work only when tested, reviewed, and merged. | Local tests are evidence for Testing. GitHub `main` still has only the initial baseline. |
| 2026-12-13 | Prepare local `frontend-dev` and `backend-dev` from `origin/main`. | Keep the existing in-progress workspace separate from the new branch refs. Any shared code baseline requires separate publication approval. |
| 2026-12-13 | Keep simulator and physical records separate and gate physical actuation. | [J04 #28](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/28) and [J05 #29](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/29) track verification before supervised hardware testing. |
| 2026-12-13 | Publication requires approval of the scanned `collaboration-baseline` commit, followed by a pull request to `main`. | Synchronize and publish developer branches only after both developers review the baseline and the approved merge is present on remote `main`. |
