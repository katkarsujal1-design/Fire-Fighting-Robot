// Sensor gateway for bench verification. It never forwards actuator commands.
#include <Arduino.h>
#include <HTTPClient.h>
#include <HardwareSerial.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <esp_system.h>
#include <esp_timer.h>
#include <time.h>

#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets.example.h"
#endif

constexpr int kRxPin = 16;
constexpr size_t kBufferCapacity = 32;
constexpr uint32_t kInitialBackoffMs = 1000;
constexpr uint32_t kMaxBackoffMs = 60000;
constexpr uint32_t kStatusIntervalMs = 5000;
constexpr uint32_t kArduinoFreshnessMs = 15000;
constexpr char kStatusTopic[] = "robot/001/status";

struct Reading {
  uint32_t sequence;
  uint64_t uptimeMs;
  time_t recorded;
  uint16_t values[3];
  char direction[6];
};

Reading queue[kBufferCapacity];
size_t head = 0;
size_t count = 0;
uint32_t dropped = 0;
uint32_t sequence = 0;
uint32_t bootId[2];
uint32_t nextUpload = 0;
uint32_t backoff = kInitialBackoffMs;
uint32_t nextMqtt = 0;
uint32_t lastStatus = 0;
uint32_t lastArduino = 0;
bool receivedArduino = false;
HardwareSerial uno(2);
WiFiClientSecure mqttTls;
PubSubClient mqtt(mqttTls);

bool validClock() {
  return time(nullptr) >= 1704067200;
}

void timestamp(time_t value, char (&buffer)[25]) {
  struct tm utc;
  gmtime_r(&value, &utc);
  strftime(buffer, sizeof(buffer), "%Y-%m-%dT%H:%M:%SZ", &utc);
}

bool due(uint32_t deadline) {
  return static_cast<int32_t>(millis() - deadline) >= 0;
}

void readLine(const char *line) {
  int left, front, right;
  char direction[6];
  int consumed = 0;
  if (sscanf(line, "S,%d,%d,%d,%5[A-Z]%n", &left, &front, &right, direction, &consumed) != 4 ||
      line[consumed] != '\0' || left < 0 || left > 1023 || front < 0 || front > 1023 ||
      right < 0 || right > 1023) return;
  if (strcmp(direction, "NONE") && strcmp(direction, "LEFT") &&
      strcmp(direction, "FRONT") && strcmp(direction, "RIGHT")) return;
  if (count == kBufferCapacity) {
    head = (head + 1) % kBufferCapacity;
    --count;
    ++dropped;
  }
  auto &item = queue[(head + count) % kBufferCapacity];
  item.sequence = ++sequence;
  item.uptimeMs = esp_timer_get_time() / 1000;
  item.recorded = validClock() ? time(nullptr) : 0;
  item.values[0] = left;
  item.values[1] = front;
  item.values[2] = right;
  strcpy(item.direction, direction);
  ++count;
  lastArduino = millis();
  receivedArduino = true;
}

void readArduino() {
  static char line[48];
  static size_t length = 0;
  static bool overflow = false;
  while (uno.available()) {
    const char value = uno.read();
    if (value == '\n') {
      if (!overflow) {
        line[length] = '\0';
        readLine(line);
      }
      length = 0;
      overflow = false;
    } else if (value != '\r') {
      if (length < sizeof(line) - 1) line[length++] = value;
      else overflow = true;
    }
  }
}

void upload() {
  if (!count || WiFi.status() != WL_CONNECTED || !validClock() || !due(nextUpload) ||
      strncmp(kTelemetryUrl, "https://", 8) || !*kDeviceKey || !*kHttpsRootCa) return;
  auto &item = queue[head];
  if (!item.recorded) {
    const uint64_t elapsed = esp_timer_get_time() / 1000 - item.uptimeMs;
    item.recorded = time(nullptr) - elapsed / 1000;
  }
  char recorded[25];
  timestamp(item.recorded, recorded);
  char payload[350];
  snprintf(payload, sizeof(payload),
    "{\"robotId\":\"001\",\"readingId\":\"%08lx%08lx-%lu\",\"leftSensor\":%u,\"frontSensor\":%u,"
    "\"rightSensor\":%u,\"fireDetected\":%s,\"direction\":\"%s\",\"recordedAt\":\"%s\"}",
    static_cast<unsigned long>(bootId[0]), static_cast<unsigned long>(bootId[1]),
    static_cast<unsigned long>(item.sequence), static_cast<unsigned>(item.values[0]),
    static_cast<unsigned>(item.values[1]), static_cast<unsigned>(item.values[2]),
    strcmp(item.direction, "NONE") ? "true" : "false", item.direction, recorded);

  WiFiClientSecure tls;
  tls.setCACert(kHttpsRootCa);
  HTTPClient http;
  http.setConnectTimeout(2500);
  http.setTimeout(4000);
  int code = -1;
  if (http.begin(tls, kTelemetryUrl)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", kDeviceKey);
    code = http.POST(String(payload));
    http.end();
  }
  const bool accepted = code >= 200 && code < 300;
  if (accepted || code == 400 || code == 413 || code == 422) {
    head = (head + 1) % kBufferCapacity;
    --count;
    if (!accepted) ++dropped;
    backoff = kInitialBackoffMs;
    nextUpload = millis() + 250;
  } else {
    nextUpload = millis() + backoff + esp_random() % 250;
    backoff = min(backoff * 2, kMaxBackoffMs);
  }
  if (dropped) {
    Serial.printf("Dropped telemetry readings: %lu\n", static_cast<unsigned long>(dropped));
    dropped = 0;
  }
}

void mqttStatus() {
  if (WiFi.status() != WL_CONNECTED || !validClock() || !*kMqttHost || !*kMqttRootCa ||
      !*kMqttUsername || !*kMqttPassword) return;
  if (!mqtt.connected()) {
    if (!due(nextMqtt)) return;
    nextMqtt = millis() + 5000;
    if (!mqtt.connect("fire-robot-001", kMqttUsername, kMqttPassword, kStatusTopic, 1, false,
      "{\"connected\":false}")) return;
    lastStatus = millis() - kStatusIntervalMs;
  }
  mqtt.loop();
  if (millis() - lastStatus >= kStatusIntervalMs) {
    lastStatus = millis();
    char reported[25];
    timestamp(time(nullptr), reported);
    char payload[200];
    const bool online = receivedArduino && millis() - lastArduino < kArduinoFreshnessMs;
    snprintf(payload, sizeof(payload),
      "{\"connected\":%s,\"mode\":\"STANDBY\",\"movement\":\"STOP\",\"pumpOn\":false,"
      "\"servoAngle\":90,\"emergency\":false,\"reportedAt\":\"%s\"}",
      online ? "true" : "false", reported);
    mqtt.publish(kStatusTopic, payload, false);
  }
}

void setup() {
  Serial.begin(115200);
  uno.begin(9600, SERIAL_8N1, kRxPin, -1);
  esp_fill_random(bootId, sizeof(bootId));
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  if (*kWifiSsid) WiFi.begin(kWifiSsid, kWifiPassword);
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  if (*kMqttRootCa) mqttTls.setCACert(kMqttRootCa);
  mqtt.setServer(kMqttHost, 8883);
  mqtt.setBufferSize(512);
  mqtt.setSocketTimeout(3);
}

void loop() {
  readArduino();
  mqttStatus();
  upload();
}
