# Smart IoT Fire Fighting Robot

A React monitoring dashboard, an Express API, and a PostgreSQL-backed simulator for a college robotics project. The dashboard distinguishes simulation data from robot 001 data and displays reported actuator commands.

## Run on Windows

Use Node.js 24 and point `backend/.env` at your local PostgreSQL 17 database. Preserve any existing environment file. For a new setup, start from [backend/.env.example](backend/.env.example).

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Push-Location backend
npx.cmd prisma generate
npx.cmd prisma migrate status
npx.cmd prisma migrate deploy
npm.cmd run db:test
npm.cmd run setup:secrets
Pop-Location
```

Open two terminals in the repository root:

```powershell
npm.cmd start
```

```powershell
npm.cmd run dev:frontend
```

Open [the dashboard](http://localhost:5173) or check the [proxied health endpoint](http://localhost:5173/api/health). The backend prints its bound port. Set frontend `BACKEND_URL` to match when using a custom port. Choose **Register with an invitation** and use your local `BOOTSTRAP_TOKEN` from `backend/.env`. The first account is the administrator. Subsequent invited accounts are viewers. Choose your own password, at least 12 characters.

The local simulator starts by default. Open **Settings** to select a simulated flame direction, change acknowledgement behavior, or stop and restart the simulator.

- [Windows and team setup](documentation/WINDOWS_SETUP.md)
- [Architecture](documentation/ARCHITECTURE.md) and [database schema](documentation/DATABASE_SCHEMA.md)
- [API](documentation/API_DOCUMENTATION.md) and [MQTT protocol](documentation/MQTT_PROTOCOL.md)
- [Hardware integration](documentation/HARDWARE_INTEGRATION.md) and [safety guidelines](documentation/SAFETY_GUIDELINES.md)
- [Testing](documentation/TESTING_GUIDE.md), [deployment](documentation/DEPLOYMENT_GUIDE.md), and [development progress](documentation/DEVELOPMENT_PROGRESS.md)
