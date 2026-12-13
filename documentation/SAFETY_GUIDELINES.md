# Prototype safety

Run the dashboard and remote command tests against the simulator first. Keep hardware command transport disabled until you have verified the original firmware, wiring, power supply, relay polarity, and component ratings with the team.

Use a physical power cutoff for supervised work. Treat remote emergency stop as supplementary. The eventual physical controller must enforce its own actuator timeout and latch emergency stop independently of Wi-Fi, MQTT, the browser, and the backend. A safe hardware reset must start from standby.

Begin hands-on verification with motor power isolated and the pump disconnected. Before any authorized powered motor check, secure the chassis with wheels clear of the work surface. This project is an educational prototype for supervised demonstrations.
