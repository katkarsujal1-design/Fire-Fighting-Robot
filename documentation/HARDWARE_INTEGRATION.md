# Hardware integration

The new Uno and ESP32 sketches are sensor-only bench firmware. Keep the existing Arduino firmware and wiring in place until the original firmware has been backed up and the team has verified the assembly. The Uno sketch uses the existing sensor assignments and leaves the actuators untouched.

| Original function | Existing Uno pin |
| --- | --- |
| Right, front, left flame | A0, A1, A2 |
| L298N ENA, IN1, IN2, IN3, IN4, ENB | D10, D9, D8, D7, D6, D5 |
| Servo signal | A4 |
| Relay signal | A5 |

The Uno Servo library uses Timer1, so attaching a servo disables PWM on D9 and D10. D10 is the existing ENA PWM pin. D9 currently serves as a digital direction input. Choose a Timer1-independent servo approach or review an ENA reassignment before restoring actuation. No wiring change was made. [Arduino Servo API](https://github.com/arduino-libraries/Servo/blob/master/docs/api.md)

In Arduino IDE, open the Uno sketch and choose Arduino Uno, then choose **Verify**. For the gateway, install the Espressif ESP32 board package and PubSubClient, select the matching DevKit board, and choose **Verify**. Copy `secrets.example.h` to ignored `secrets.h` for an eventual bench upload and use the HTTPS and EMQX root certificates. Calibrate sensor polarity and threshold before enabling physical flame detection.

The Uno outputs bounded serial lines at 9600 baud. The ESP32 sketch expects the Uno TX signal through level shifting on its configured RX pin. Check board pin availability, level shifting, common reference, module ratings, and the existing USB/UART usage before attaching the hardware. The ESP32 holds 32 samples in memory, sends them oldest first with stable IDs and timestamps, and retries with exponential backoff. Device restarts clear the in-memory buffer.

The gateway currently sends telemetry and monitoring status. It does not receive or forward actuator commands. Review actual firmware, power supply, wiring, and component ratings with the team before implementing the physical command path or energizing actuators.
