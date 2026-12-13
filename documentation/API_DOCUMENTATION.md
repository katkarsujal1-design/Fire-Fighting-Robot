# HTTP and Socket.IO API

Requests and responses use JSON. User endpoints take an authorization bearer token. Monitoring and history are available to both roles. Commands and simulator settings changes require an administrator.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Check API database connectivity |
| POST | /api/auth/register | Invite-only account setup |
| POST | /api/auth/login | Return a one-hour access token |
| GET | /api/auth/me | Return the current account |
| GET | /api/robot/status | Read status and command transport availability |
| GET | /api/sensors/latest | Read the latest stored sample |
| GET | /api/sensors/history | Read paginated samples |
| POST | /api/device/telemetry | Submit authenticated telemetry |
| POST | /api/robot/commands | Create a pending command |
| GET | /api/robot/commands | Read command history |
| GET | /api/incidents | Read fire incident history |
| GET | /api/logs | Read system logs |
| GET | /api/analytics/summary | Read dashboard totals |
| GET, PATCH | /api/simulation | Read or configure simulation |

Registration requires the `X-Bootstrap-Token` header and a username, email, and password. Device telemetry requires `X-Device-Key` and fields `robotId`, `readingId`, `leftSensor`, `frontSensor`, `rightSensor`, `fireDetected`, `direction`, and ISO 8601 `recordedAt`. The physical device uses robot 001. An accepted retry returns a successful duplicate result if the reading was stored.

Dashboard endpoints accept `robotId=001` or `robotId=sim-001`. The default target is the simulator. History also accepts `from`, `to`, `limit` (up to 250), and `offset`. Page responses include `items` and `hasMore`.

Command requests send an uppercase `type` and a `value` object. Applicable properties are `direction`, `on`, `angle`, `mode`, or `active`. The backend supplies command durations and expiry. A command can be pending, acknowledged, rejected, expired, or failed.

Socket.IO clients pass `auth: { token }`. Events include `sensor:update`, `robot:status`, `robot:connection`, `incident:detected`, `command:ack`, and `command:failed`. Client commands use the REST endpoint.
