# Shared API contract

[J01 #6](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/6) ? Draft for both developers to review. This is the coordination baseline for `backend/routes/`, `backend/validators/`, and `frontend/src/services/`. The [API reference](API_DOCUMENTATION.md) contains the endpoint inventory.

## Accounts and authentication

- One login screen and one shared dashboard. Two separately provisioned admin identities have access to the same robot records. Both can perform authorized admin actions. Customer-facing dashboards are outside scope.
- `POST /api/auth/login` accepts JSON `{ username, password }` or `{ email, password }` and returns `{ token, user }`. The public user record includes `id`, `username`, `email`, and `role`. Protected requests pass `Authorization: Bearer <token>`. `GET /api/auth/me` returns `{ user }`.
- The API accepts the existing bootstrap token to create the first admin, then viewers. For local development, `ALLOW_LOCAL_REGISTRATION=true` enables token-free viewer signup and binds the backend to `127.0.0.1`. Production retains the bootstrap requirement. The second-admin provisioning procedure and verification are tracked in [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8) and [F03 #9](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/9). Keep roles on the server and access tokens out of URLs and logs.
- `POST /api/device/telemetry` uses `X-Device-Key` with the physical target `001`. Use a stable `readingId` for retries, three numeric directional sensor readings, flame detection data, and ISO 8601 `recordedAt`. A duplicate may return 200 with `{ stored: false, duplicate: true }`.

## Robot reads, commands, and events

| Concern | Contract |
| --- | --- |
| Target | Dashboard requests pass `robotId=001` for physical or `robotId=sim-001` for simulation. The current default is `sim-001`. Keep their readings and controls separate. |
| History | Accepts `from`, `to`, `limit` up to 250, and `offset`. Returns `{ items, hasMore }`. Transmit ISO timestamps and display IST in the browser. |
| Commands | `POST /api/robot/commands` uses admin authentication and JSON `{ type, value }`. A 202 acknowledges submission. Query command history or process acknowledgement events for the outcome. |
| Status | Read `/api/robot/status` and `/api/sensors/latest` at initialization and after reconnect. Mark old data stale if the connection is lost. |
| Live updates | Socket.IO authenticates with `auth: { token }`. Handle `sensor:update`, `robot:status`, `robot:connection`, `incident:detected`, `command:ack`, and `command:failed`. Filter incoming messages by robot identity. |
| Errors | The standard error body contains `error`. Handle 400 invalid input, 401 invalid session or credentials, 403 permission denied, 404 missing resource, 409 current-state conflict, and 429 rate limiting. A 503 health response indicates unavailable database service. |

Changes to fields, permissions, or status meanings should get both developers' review through [J01 #6](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/6). Include sanitized request/response examples and a test reference when handing off a change.
