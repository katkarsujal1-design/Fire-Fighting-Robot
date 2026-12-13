# Architecture

The browser uses the Express REST API for authentication and snapshots, then subscribes to authenticated Socket.IO updates. A Socket.IO reconnect refreshes the snapshot. A fresh device status report and a current socket connection are required to offer commands. Live sensor cards also require recent telemetry.

The ESP32 sends HTTPS telemetry to Express, which writes the three readings as a single PostgreSQL row. MQTT transports robot status, commands, and device acknowledgements. A successful publish leaves a command pending. Only the robot acknowledgement or the simulator settles it as acknowledged.

| Channel | Local development | Hosted target |
| --- | --- | --- |
| Frontend | Vite on 5173 | GitHub Pages |
| API and live events | Express on 5001 | Render |
| Database | PostgreSQL 17 and Prisma 7 | Neon |
| Physical transport | Configurable MQTT over TLS | EMQX Cloud Serverless |

Robot `001` is the physical target. `sim-001` has separate readings, commands, and incidents and dispatches exclusively to the simulator. The browser uses HashRouter for GitHub Pages navigation. Sensor history and incident timestamps display in Indian Standard Time.
