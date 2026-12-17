#include "secrets.h"   // SECRET_SSID, SECRET_PASS, SECRET_API_KEY (not in git)
#include "config.h"    // SERVER_URL, ROOT_CA
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include "DHTesp.h"

const int DHT_PIN = 16;
const unsigned long SEND_INTERVAL_MS = 10UL * 60 * 1000;  // one reading every 10 minutes
const unsigned long FIRST_READING_MS = 5000;              // first reading soon after boot (DHT22 needs ~2s)
const unsigned long RETRY_AFTER_FAIL_MS = 60UL * 1000;    // after a failed cycle, try again in a minute
const int SENSOR_ATTEMPTS = 3;
const int HTTP_ATTEMPTS = 3;
const unsigned long WIFI_TIMEOUT_MS = 20000;
const uint16_t HTTP_TIMEOUT_MS = 30000;                   // Render may need a while to wake up

DHTesp dht;
unsigned long lastSend = 0;
bool sentOnce = false;

// Makes the next cycle start RETRY_AFTER_FAIL_MS from now instead of a full interval.
void retrySoon(unsigned long now) {
  lastSend = now - (SEND_INTERVAL_MS - RETRY_AFTER_FAIL_MS);
}

bool ensureWiFi() {
  if (WiFi.status() == WL_CONNECTED) return true;
  Serial.print("Connecting to WiFi");
  WiFi.disconnect();
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi not available, will try again next cycle");
    return false;
  }
  Serial.print("WiFi connected, IP: ");
  Serial.println(WiFi.localIP());
  return true;
}

// Reads the DHT22, retrying a failed read. Returns false if every attempt failed.
bool readSensor(float &temperature, float &humidity) {
  for (int attempt = 1; attempt <= SENSOR_ATTEMPTS; attempt++) {
    TempAndHumidity v = dht.getTempAndHumidity();
    if (dht.getStatus() == DHTesp::ERROR_NONE && !isnan(v.temperature) && !isnan(v.humidity)) {
      temperature = v.temperature;
      humidity = v.humidity;
      return true;
    }
    Serial.printf("DHT read failed (%s), attempt %d/%d\n", dht.getStatusString(), attempt, SENSOR_ATTEMPTS);
    delay(2500);  // the DHT22 needs 2 seconds between reads
  }
  return false;
}

// POSTs one reading over verified HTTPS. Retries network errors and 5xx; a 4xx is not retried.
bool sendReading(float temperature, float humidity) {
  char body[64];
  snprintf(body, sizeof(body), "{\"temperature\":%.1f,\"humidity\":%.1f}", temperature, humidity);

  for (int attempt = 1; attempt <= HTTP_ATTEMPTS; attempt++) {
    WiFiClientSecure client;
    client.setCACert(ROOT_CA);

    HTTPClient http;
    http.setTimeout(HTTP_TIMEOUT_MS);
    http.setConnectTimeout(HTTP_TIMEOUT_MS);
    if (!http.begin(client, SERVER_URL)) {
      Serial.println("http.begin failed");
      return false;
    }
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-API-KEY", SECRET_API_KEY);

    int code = http.POST(body);
    if (code > 0) {
      Serial.printf("HTTP %d: %s\n", code, http.getString().c_str());
    } else {
      Serial.printf("HTTP error: %s\n", http.errorToString(code).c_str());
    }
    http.end();

    if (code >= 200 && code < 300) return true;
    if (code >= 400 && code < 500) return false;  // our request is wrong; repeating will not help
    if (attempt < HTTP_ATTEMPTS) {
      unsigned long wait = attempt * 10000UL;
      Serial.printf("Retrying in %lu s\n", wait / 1000);
      delay(wait);
    }
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  dht.setup(DHT_PIN, DHTesp::DHT22);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  ensureWiFi();
}

void loop() {
  unsigned long now = millis();
  bool due = sentOnce ? (now - lastSend >= SEND_INTERVAL_MS) : (now >= FIRST_READING_MS);
  if (!due) {
    delay(200);
    return;
  }
  lastSend = now;
  sentOnce = true;

  float t, h;
  if (!readSensor(t, h)) {
    Serial.println("Sensor read failed, retrying in a minute");
    retrySoon(now);
    return;
  }
  Serial.printf("Temp: %.1fC, Humidity: %.1f%%\n", t, h);

  if (!ensureWiFi() || !sendReading(t, h)) {
    Serial.println("Reading was not saved, retrying in a minute");
    retrySoon(now);
  }
}
