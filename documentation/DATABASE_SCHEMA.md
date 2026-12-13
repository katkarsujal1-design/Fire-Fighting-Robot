# PostgreSQL schema

| Table | Purpose |
| --- | --- |
| `users` | Unique email and username, bcrypt hash, role, and account timestamps |
| `robot_status` | Last reported command state, emergency latch, connection and telemetry timestamps |
| `sensor_readings` | Three ADC readings per sample, direction, and separate device and server timestamps |
| `control_commands` | Submitter, bounded command parameters, expiry, and acknowledgement outcome |
| `fire_incidents` | Detection transitions with direction, pump command and close timestamp |
| `system_logs` | Operational events and severity |

The additive migration creates the five new tables and backfills legacy readings with a stable ID and unknown direction. The existing `recordedAt` column keeps its UTC timestamp convention. Individual devices must preserve `readingId` when retrying. Storage coalesces normal records within `TELEMETRY_INTERVAL_MS`, and detection transitions bypass the interval. Robot rows and a composite unique constraint protect storage against concurrent retries.

The adapter sets a five-connection pool with a five-second connection timeout. Set `DATABASE_URL` to the runtime connection and optionally set `DIRECT_URL` for Prisma CLI migrations.

Before applying an incremental migration to a shared database, make a restricted-access custom-format backup with pgAdmin or `pg_dump.exe`, check that the archive can be listed with `pg_restore.exe --list`, and review the SQL. Restore rehearsals belong in a separate database. To apply reviewed migrations locally, run `npx.cmd prisma migrate deploy` from `backend`.
