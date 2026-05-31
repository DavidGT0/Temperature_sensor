#include "secrets.h"
#include <WiFi.h>
#include <HTTPClient.h>
#include "DHTesp.h"

DHTesp dht;

void setup() {
  Serial.begin(115200);
  
  dht.setup(16, DHTesp::DHT22); 

  Serial.print("Connecting to WiFi");
  WiFi.begin(SECRET_SSID, SECRET_PASS);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi connected!");
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  delay(600000); 

  if (WiFi.status() == WL_CONNECTED) {
  
    HTTPClient http; 
    
    http.begin("https://temperature-sensor-rjj5.onrender.com/update-sensor");
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-API-KEY", SECRET_API_KEY);

    float h = dht.getHumidity();
    float t = dht.getTemperature();

    Serial.print("Temp: ");
    Serial.print(t);
    Serial.print("C, Humidity: ");
    Serial.print(h);
    Serial.println("%");

    String httpRequestData = "{\"temperature\":" + String(t) + ",\"humidity\":" + String(h) + "}";

    int httpResponseCode = http.POST(httpRequestData);

    if (httpResponseCode > 0) {
      Serial.print("HTTP Response code: ");
      Serial.println(httpResponseCode);
    } else {
      Serial.print("Error code: ");
      Serial.println(httpResponseCode);
    }
    
    http.end();
    
  } else {
    Serial.println("WiFi Disconnected...");
    WiFi.begin(SECRET_SSID, SECRET_PASS); 
  }
}
