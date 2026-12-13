# MQTT protocol

Use an EMQX Serverless deployment with TLS on 8883. Configure distinct usernames, passwords, and topic permissions for the backend and the device. Use the CA from the deployment overview when required. Set `MQTT_CA` to a PEM certificate if the broker chain is outside the Node trust store.

| Topic pattern | Publisher | Subscriber |
| --- | --- | --- |
| `robot/001/movement`, `pump`, `servo`, `mode`, `emergency` | Backend | Verified device or bench client |
| `robot/001/status`, `ack` | Device or bench client | Backend |

Commands use non-retained QoS 0 with MQTT 5 message expiry and contain `commandId`, `robotId`, `type`, `value`, `issuedAt`, and `expiresAt`. A verified controller must independently enforce expiry, deduplicate IDs and report its own outcome. ACKs carry `commandId` and a Boolean `accepted`. Backend settlement ignores duplicates and late acknowledgements.

Device status reports contain `connected`, `mode`, `movement`, `pumpOn`, `servoAngle`, `emergency`, and ISO `reportedAt`. An offline Last Will uses `{"connected":false}` without retention. Keep physical publishing disabled until hardware integration is approved.

For a monitoring-only MQTTX test, use a separate bench credential, connect with TLS enabled and the broker CA, and publish a fresh status report to `robot/001/status`. Verify the monitor shows the status and later shows it as stale if reports stop. To test command acknowledgement and expiry locally without a broker, use the simulation settings. [EMQX Serverless connection guide](https://docs.emqx.com/en/cloud/latest/deployments/port_guide_serverless.html)
