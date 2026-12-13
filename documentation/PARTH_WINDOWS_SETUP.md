# Windows setup for Parth

Use these commands after the collaboration baseline is approved and merged, and the team publishes `frontend-dev`. Install Git for Windows, Node.js 24, and PostgreSQL 17 with its command-line tools. Keep the app and database on your workstation.

## Clone the approved baseline

Open Windows PowerShell and run:

```powershell
Set-Location $env:USERPROFILE
git clone https://github.com/katkarsujal1-design/Fire-Fighting-Robot.git
Set-Location Fire-Fighting-Robot
git switch --track origin/frontend-dev
git status --short --branch
node --version
npm.cmd --version
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
```

If you already have a clone with changes, check `git status --short` first. Keep your changes in that clone and use a separate directory for the fresh setup if needed.

## Create your local database

Start PostgreSQL 17. Open its SQL Shell or launch the client from PowerShell:

```powershell
$parthPsql = Join-Path $env:ProgramFiles 'PostgreSQL\17\bin\psql.exe'
& $parthPsql -h localhost -p 5432 -U postgres -d postgres
```

At the PostgreSQL prompt, run the following for a new installation. The password command prompts without echoing the password. Choose a new password for your workstation.

```sql
CREATE ROLE robot_dev LOGIN;
\password robot_dev
CREATE DATABASE fire_robot_db OWNER robot_dev;
\q
```

If the role or database already exists, verify it is your local project instance and reuse its credentials. Run migrations against your own development database.

## Configure the app

Run this from the repository root. The first block initializes a new private `backend/.env`. If it already exists, it preserves the file.

```powershell
if (-not (Test-Path -LiteralPath 'backend/.env')) {
    $parthDbSecret = Read-Host 'Local robot_dev PostgreSQL password' -AsSecureString
    $parthDbCredential = [System.Management.Automation.PSCredential]::new('robot_dev', $parthDbSecret)
    $parthDbEncoded = [Uri]::EscapeDataString($parthDbCredential.GetNetworkCredential().Password)
    $parthConfig = [IO.File]::ReadAllText((Resolve-Path -LiteralPath 'backend/.env.example').Path)
    $parthEnvFile = Join-Path (Get-Location).Path 'backend/.env'
    [IO.File]::WriteAllText($parthEnvFile, $parthConfig.Replace('replace_me', $parthDbEncoded))
    Remove-Variable parthDbSecret, parthDbCredential, parthDbEncoded, parthConfig, parthEnvFile
}
Push-Location backend
try {
    npx.cmd prisma generate
    if ($LASTEXITCODE -ne 0) { throw 'Prisma generation failed' }
    npx.cmd prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw 'Local migrations failed' }
    npm.cmd run db:test
    if ($LASTEXITCODE -ne 0) { throw 'Local database check failed' }
    npm.cmd run setup:secrets
    if ($LASTEXITCODE -ne 0) { throw 'Local app secret setup failed' }
} finally {
    Pop-Location
}
```

Keep `SIMULATION_ENABLED=true` and `HARDWARE_CONTROL_ENABLED=false` for frontend development. The sample config uses backend port 5001 and frontend port 5173. Your own database and secret values stay in the ignored environment file.

## Run and start a task

Start each command in a separate PowerShell terminal at the repository root:

```powershell
npm.cmd run dev
```

```powershell
npm.cmd run dev:frontend
```

Open [the dashboard](http://localhost:5173). Check the proxy using `Invoke-RestMethod http://localhost:5173/api/health`. On your local database, use **Register with an invitation** with the locally generated bootstrap token from your editor and choose your own app password. The first account is a local admin. The shared two-admin provisioning work remains tracked in [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8).

If you override the backend to port 5002, set `$env:PORT = '5002'` in the backend terminal and `$env:BACKEND_URL = 'http://127.0.0.1:5002'` in the frontend terminal before starting the commands. If you change the frontend port, match the backend's `FRONTEND_URL` to that browser origin.

To begin work once feature development resumes, confirm the issue in [the tracker](TASK_TRACKER.md). Update your local `frontend-dev` with `git pull --ff-only origin frontend-dev` from a clean checkout, then create a task branch such as `git switch -c frontend/F11-browser-regression`. Run `npm.cmd run lint` and `npm.cmd run build` before handing work off to the backend reviewer.
