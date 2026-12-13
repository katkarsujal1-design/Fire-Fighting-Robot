// Sensor-only sketch for bench verification. Preserve the existing controller firmware.
#include <Arduino.h>

constexpr uint8_t kLeftPin = A2;
constexpr uint8_t kFrontPin = A1;
constexpr uint8_t kRightPin = A0;
constexpr uint32_t kSampleIntervalMs = 5000;
constexpr bool kCalibrationVerified = false;
constexpr bool kLowerValueMeansFlame = true;
constexpr int kFlameThreshold = 0; // Set only after calibration with the actual modules.

const char *detectDirection(const int (&readings)[3]) {
  if (!kCalibrationVerified) return "NONE";
  size_t best = 0;
  for (size_t index = 1; index < 3; ++index) {
    const bool moreIntense = kLowerValueMeansFlame
      ? readings[index] < readings[best] : readings[index] > readings[best];
    if (moreIntense) best = index;
  }
  const bool aboveThreshold = kLowerValueMeansFlame
    ? readings[best] <= kFlameThreshold : readings[best] >= kFlameThreshold;
  const char *directions[] = { "LEFT", "FRONT", "RIGHT" };
  return aboveThreshold ? directions[best] : "NONE";
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  static uint32_t lastSample = millis() - kSampleIntervalMs;
  const uint32_t now = millis();
  if (now - lastSample < kSampleIntervalMs) return;
  lastSample = now;
  const int readings[] = { analogRead(kLeftPin), analogRead(kFrontPin), analogRead(kRightPin) };
  Serial.print(F("S,"));
  Serial.print(readings[0]);
  Serial.print(',');
  Serial.print(readings[1]);
  Serial.print(',');
  Serial.print(readings[2]);
  Serial.print(',');
  Serial.println(detectDirection(readings));
}
