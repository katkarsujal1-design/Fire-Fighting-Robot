# Baseline publication review

Repository [Fire-Fighting-Robot](https://github.com/katkarsujal1-design/Fire-Fighting-Robot) ? Review date 13 December 2026.

The local `collaboration-baseline` branch starts from public `main` commit `b385434`. It preserves the existing application, migrations, dependency lockfiles, embedded sketches, and shared documentation. Baseline preparation leaves the development branch tips and GitHub issue statuses intact.

## Verification

| Check | Result |
| --- | --- |
| Clean `npm ci --offline --no-audit --no-fund` | Passed for the root, backend, and frontend lockfiles in temporary directories. |
| `npx.cmd prisma generate` | Passed from clean backend dependencies with Prisma Client 7.10.1. |
| `npm.cmd run lint` | Passed. |
| `npm.cmd run build` | Passed with non-blocking module-level directive warnings from React Router and Lucide React. |
| `npx.cmd prisma validate` | Passed. |
| `npx.cmd prisma migrate status` | Passed. Both migrations are applied to the local database. |
| `npm.cmd run db:test` | Passed. The local database returned a sensor reading count. |
| Backend `npm.cmd test` with Edge | Passed, one suite and zero skipped. Tests used a separate temporary PostgreSQL 17 instance. |
| Git and environment checks | The original history passed a redacted Gitleaks 8.30.1 scan. Staged blobs and credential templates are scanned before committing. |

Live MQTT, hardware operation, embedded compilation, and public deployment were outside these checks. The two-admin provisioning gap remains tracked in [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8).

## Approval gates

1. Review the manifest and commit. Approval is required before pushing the baseline and opening a pull request to `main`.
2. Record both developers' reviews and verify the approved merge is on remote `main`.
3. Verify that both developer branch refs can fast-forward to approved `origin/main`. Preserve any divergent work and coordinate with the owner. Publish both development branches without force-pushing.
4. Use [Parth's Windows setup guide](PARTH_WINDOWS_SETUP.md) after the branches are published. Keep the 30 development issues open throughout the baseline setup.

## Complete proposed repository tree

This includes the unchanged license. Private configuration, dependency directories, generated clients, build artifacts, locally installed skill copies, and the IDE skill installer lock are excluded.

- `.github/workflows/pages.yml`
- `.gitignore`
- `AGENTS.md`
- `LICENSE`
- `README.md`
- `backend/.env.example`
- `backend/.gitignore`
- `backend/config.js`
- `backend/database/client.js`
- `backend/middleware/auth.js`
- `backend/package-lock.json`
- `backend/package.json`
- `backend/prisma.config.ts`
- `backend/prisma/migrations/20261213105836_initial_setup/migration.sql`
- `backend/prisma/migrations/20261213160000_robot_monitoring/migration.sql`
- `backend/prisma/migrations/migration_lock.toml`
- `backend/prisma/schema.prisma`
- `backend/prisma7.config.ts`
- `backend/routes/api.js`
- `backend/routes/auth.js`
- `backend/scripts/local-secrets.js`
- `backend/server.js`
- `backend/services/commands.js`
- `backend/services/mqtt.js`
- `backend/services/telemetry.js`
- `backend/simulator/index.js`
- `backend/test-db.js`
- `backend/tests/browser-smoke.js`
- `backend/tests/integration.test.js`
- `backend/utils/errors.js`
- `backend/validators/robot.js`
- `documentation/API_CONTRACT.md`
- `documentation/API_DOCUMENTATION.md`
- `documentation/ARCHITECTURE.md`
- `documentation/BACKEND_PROGRESS.md`
- `documentation/BASELINE_PUBLICATION.md`
- `documentation/DATABASE_SCHEMA.md`
- `documentation/DECISION_LOG.md`
- `documentation/DEPLOYMENT_GUIDE.md`
- `documentation/DEVELOPMENT_PROGRESS.md`
- `documentation/FRONTEND_PROGRESS.md`
- `documentation/HARDWARE_INTEGRATION.md`
- `documentation/KNOWN_ISSUES.md`
- `documentation/MQTT_PROTOCOL.md`
- `documentation/PARTH_WINDOWS_SETUP.md`
- `documentation/SAFETY_GUIDELINES.md`
- `documentation/TASK_TRACKER.md`
- `documentation/TESTING_GUIDE.md`
- `documentation/WINDOWS_SETUP.md`
- `embedded/arduino/robot_controller/robot_controller.ino`
- `embedded/esp32/robot_gateway/robot_gateway.ino`
- `embedded/esp32/robot_gateway/secrets.example.h`
- `frontend/.env.example`
- `frontend/eslint.config.js`
- `frontend/index.html`
- `frontend/main.js`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/App.jsx`
- `frontend/src/components/Telemetry.jsx`
- `frontend/src/components/Trend.jsx`
- `frontend/src/hooks/useRobot.js`
- `frontend/src/index.css`
- `frontend/src/main.jsx`
- `frontend/src/pages/Controls.jsx`
- `frontend/src/pages/History.jsx`
- `frontend/src/pages/Login.jsx`
- `frontend/src/services/api.js`
- `frontend/style.css`
- `frontend/vite.config.js`
- `package-lock.json`
- `package.json`
- `render.yaml`
