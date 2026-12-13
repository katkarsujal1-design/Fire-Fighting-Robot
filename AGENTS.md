# Fire Fighting Robot collaboration

## Ownership

| Area | Developer | Local base branch | Main folder |
| --- | --- | --- | --- |
| Frontend F01?F12 | @parthvichare20 | `frontend-dev` | `frontend/` |
| Backend, database, and IoT B01?B12 | @katkarsujal1-design | `backend-dev` | `backend/` |
| J01?J04 | Both developers | Coordinate before starting | Backend developer leads |
| J05?J06 | Both developers | Coordinate before starting | Frontend developer leads |

The product has one shared dashboard and common login for two individual admin accounts. It has no customer dashboard. Use [Project #1](https://github.com/users/katkarsujal1-design/projects/1) as the live status source and [the tracker](documentation/TASK_TRACKER.md) to find issue IDs, implementation owners, and blockers.

## Claim and hand off work

1. Before editing, check `git status --short`, the current branch, the board item, dependencies, and the applicable [frontend](documentation/FRONTEND_PROGRESS.md) or [backend](documentation/BACKEND_PROGRESS.md) progress log. Preserve other developers' changes. The prepared branch refs start at the published baseline. Confirm the agreed code baseline before switching from the dirty main workspace or creating a task branch.
2. Work on one claimed issue at a time. The designated lead implements joint work and the other developer reviews. Coordinate overlapping files and changes to the [API contract](documentation/API_CONTRACT.md) before making them.
3. Record in the issue and progress log the task ID, owner, branch, files touched, last completed step, test commands and results, unresolved blockers, and the exact next step. Link the review and merge once available. Record cross-team decisions in [DECISION_LOG.md](documentation/DECISION_LOG.md) and reproducible gaps in [KNOWN_ISSUES.md](documentation/KNOWN_ISSUES.md).
4. Use the board's existing statuses. **Todo** means implementation has not started. **In Progress** means the owner is actively implementing or repairing. **Testing** means implementation is available and acceptance checks or review are underway. **Blocked** requires an explicit blocker and unblock condition. **Done** requires verified acceptance criteria, review, and merge.
5. Stage only the intended task files after checking Git's ignore decisions and the staged diff. Keep environment files, credentials, tokens, private keys, and dependencies local. Publishing, merging, deploying, and physical actuation require the project's separate approvals.

## Publishing the collaboration baseline

Review [the publication report](documentation/BASELINE_PUBLICATION.md). Push only the approved baseline commit for a pull request to `main`. After both developer reviews and the approved merge, verify both development branch refs can fast-forward to the new `origin/main` before publishing them. Preserve any divergent work and resolve it with the owners. Use [the Windows setup for Parth](documentation/PARTH_WINDOWS_SETUP.md) for a fresh clone. Keep all 30 existing issues open during baseline preparation.
