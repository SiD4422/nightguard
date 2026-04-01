// ─────────────────────────────────────────────────────────────────────────────
// NightGuard ESP8266 Firmware
// Reads a force-sensitive resistor (FSR) on A0 (10-bit ADC),
// classifies the bite force, and POSTs events to your Next.js API.
// ─────────────────────────────────────────────────────────────────────────────

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>

// ── Configuration ──────────────────────────────────────────────────────────
const char* WIFI_SSID     = "ABCD";
const char* WIFI_PASSWORD = "76543218";

// Your deployed Next.js URL (or ngrok tunnel during dev)
const char* API_URL       = "https://your-app.vercel.app/api/ws-bridge";
const char* DEVICE_SECRET = "change-me-to-a-random-string";  
const char* DEVICE_ID     = "NG-ESP8266-0001";                 

// ── Pin config ─────────────────────────────────────────────────────────────
const int FSR_PIN       = A0;           // ESP8266 ONLY has A0 for analog reads
const int VIBRATE_PIN   = D1;           // Optional haptic motor (GPIO 5)
const int LED_PIN       = LED_BUILTIN;  // Built-in LED for status (Usually D4)

// ── Thresholds (Scaled down for 10-bit ADC: 0-1023) ────────────────────────
int MILD_THRESHOLD     = 200;
int MODERATE_THRESHOLD = 500;
int SEVERE_THRESHOLD   = 800;
int DEBOUNCE_MS        = 300;

// ── State ──────────────────────────────────────────────────────────────────
unsigned long lastEventTime = 0;
unsigned long episodeStart  = 0;
bool inEpisode              = false;

// ── Setup ──────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  pinMode(VIBRATE_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);

  Serial.println("\nNightGuard ESP8266 starting...");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 20) {
    delay(500);
    Serial.print(".");
    retries++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected! IP: " + WiFi.localIP().toString());
    // ESP8266 built-in LEDs are usually active LOW (LOW = ON)
    digitalWrite(LED_PIN, LOW); 
  } else {
    Serial.println("\nWiFi failed — running in offline mode");
  }

  // Warm up ADC
  for (int i = 0; i < 10; i++) analogRead(FSR_PIN);
}

// ── Helpers ────────────────────────────────────────────────────────────────
String classify(int adc) {
  if (adc < MILD_THRESHOLD)     return "idle";
  if (adc < MODERATE_THRESHOLD) return "mild";
  if (adc < SEVERE_THRESHOLD)   return "moderate";
  return "severe";
}

void vibrate(int ms) {
  digitalWrite(VIBRATE_PIN, HIGH);
  delay(ms);
  digitalWrite(VIBRATE_PIN, LOW);
}

bool postEvent(int adc, unsigned long durationMs) {
  if (WiFi.status() != WL_CONNECTED) return false;

  // ESP8266 requires a secure client to hit HTTPS endpoints
  WiFiClientSecure client;
  client.setInsecure(); // Bypasses SSL certificate fingerprinting for prototyping

  HTTPClient http;
  http.begin(client, API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-secret", DEVICE_SECRET);

  // Using v7 syntax (Handles memory automatically)
  JsonDocument doc; 
  doc["device_id"]   = DEVICE_ID;
  doc["adc"]         = adc;
  doc["duration_ms"] = (int)durationMs;

  String body;
  serializeJson(doc, body);

  int httpCode = http.POST(body);
  bool ok = (httpCode == 200 || httpCode == 201);

  if (!ok) {
    Serial.printf("POST failed: %d\n", httpCode);
  }

  http.end();
  return ok;
}

// ── Main loop ──────────────────────────────────────────────────────────────
void loop() {
  // Multi-sample average to reduce noise
  long sum = 0;
  for (int i = 0; i < 8; i++) sum += analogRead(FSR_PIN);
  int adc = (int)(sum / 8);

  String level = classify(adc);
  unsigned long now = millis();

  // ── Episode detection ────────────────────────────────────────────────────
  bool activeClench = (adc >= MILD_THRESHOLD);

  if (activeClench && !inEpisode) {
    // Episode start
    inEpisode    = true;
    episodeStart = now;

    Serial.printf("Episode start: ADC=%d level=%s\n", adc, level.c_str());

    // Haptic alert for severe
    if (level == "severe") vibrate(200);

  } else if (!activeClench && inEpisode) {
    // Episode end — post to API if debounce has passed
    unsigned long duration = now - episodeStart;
    inEpisode = false;

    if ((now - lastEventTime) >= (unsigned long)DEBOUNCE_MS) {
      Serial.printf("Episode end: duration=%lums\n", duration);
      postEvent(adc, duration);
      lastEventTime = now;
    }
  }

  // Also post raw ADC for the live stream view every 100ms
  static unsigned long lastStream = 0;
  if (now - lastStream >= 100) {
    if (adc >= MILD_THRESHOLD) {
      // Uncomment the line below if you want to aggressively stream LIVE data to the dashboard
      // postEvent(adc, 0); 
    }
    lastStream = now;
    Serial.printf("ADC: %d | Level: %s\n", adc, level.c_str());
  }

  delay(10);
}