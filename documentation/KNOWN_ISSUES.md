# Known issues

| Area | Observed gap | Tracked work |
| --- | --- | --- |
| Admin provisioning | Registration creates the first account as ADMIN and later accounts as VIEWER. Both approved developers need separate administrator accounts. | [B04 #8](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/8), [F03 #9](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/9) |
| Shared baseline | The existing implementation and tests live in a dirty local workspace. Remote `main` contains only the initial README and license. Local development branches point to that baseline. | [Decision log](DECISION_LOG.md) |
| MQTT credentials | Live EMQX verification requires an endpoint, TLS material as applicable, and restricted test credentials. | [B10 #22](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/22) |
| Hardware and safety | The sketches are sensor-only and require compile and bench verification. Original firmware, pin map, power supply, component ratings, and cutoff checks remain open. | [J02 #26](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/26), [J03 #27](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/27), [J04 #28](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/28), [J05 #29](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/29) |
| Deployment | Workflow and service configuration exist locally. Production verification depends on approved infrastructure and publication. | [F12 #25](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/25), [B12 #24](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/24) |
| Frontend build | The current production build succeeds with non-blocking dependency directive warnings. Record test impact if behavior changes. | [F11 #21](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/21) |
| EMBER legacy browser smoke | The optional legacy Edge smoke script expects the original email input and Dashboard heading. The EMBER browser sweep covers username sign-in, the Overview chart, and navigation. | [F11 #21](https://github.com/katkarsujal1-design/Fire-Fighting-Robot/issues/21) |
