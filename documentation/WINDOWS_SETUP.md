# Windows and team setup

1. Use Node 24, PowerShell, PostgreSQL 17, and pgAdmin on each developer's computer.
2. Use separate local databases and keep local credentials in the ignored `backend/.env`. Follow the [root setup](../README.md) from the repository root.
3. Check only the API and browser URLs to diagnose port collisions. If the backend is already serving on the configured port, reuse it. The fallback port is 5001 when `backend/.env` leaves `PORT` unset. To start a separate instance, set `$env:PORT = '5002'` in its terminal and `$env:BACKEND_URL = 'http://127.0.0.1:5002'` in the frontend terminal.
4. For a frontend port change, run `npm.cmd --prefix frontend run dev -- --port 5174`. Set `FRONTEND_URL` to the matching browser origin in the backend terminal before starting it.
5. Use a feature branch per change. Review migration SQL together and commit schema changes with migrations and updated lockfiles. Keep generated clients, dependency directories, build outputs, and environment secrets out of Git.

If the PostgreSQL login fails, confirm in pgAdmin that the selected instance listens on localhost:5432, the `robot_dev` login is enabled, and its privileges cover the intended database and schema. URL-encode special characters in the connection string password. The integration suite needs an isolated database or a role that can create its designated test schema.

## Fresh clone for Parth

Follow the [Parth setup guide](PARTH_WINDOWS_SETUP.md) after the reviewed baseline is merged and `frontend-dev` is published. It covers creating a separate local database, filling the private environment, running migrations, and starting both servers.
