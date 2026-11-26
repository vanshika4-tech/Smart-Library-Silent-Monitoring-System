    #include <WiFi.h>
    #include <HTTPClient.h>
    #include <ArduinoJson.h>
    #include <Wire.h>
    #include <LiquidCrystal_I2C.h>
    #include <Adafruit_MPU6050.h>
    // ==========================================
    // WIFI & SERVER CONFIGURATION
    // ==========================================
    #include "secrets.h"
    String zoneName = "Zone A";

    // ==========================================
    // SENSOR PINS (ESP32)  
    // ==========================================

    #define SOUND_SENSOR_PIN 13   // KY-037 / digital sound sensor DO pin
    #define PIR_SENSOR_PIN   12   // HC-SR501 PIR sensor

    // ==========================================
    // ULTRASONIC SENSOR PINS
    // ==========================================

    #define TRIG_PIN 26
    #define ECHO_PIN 27

    // ==========================================
    // OUTPUT PINS
    // ==========================================

    #define BUZZER_PIN 25
    #define LED_PIN    14

    // ==========================================
    // L298N MOTOR DRIVER PINS
    // ==========================================

    #define IN1 18   // Left Motor Forward
    #define IN2 19   // Left Motor Backward
    #define IN3 32   // Right Motor Forward
    #define IN4 33   // Right Motor Backward

    // ==========================================
    // LCD (I2C: SDA=21, SCL=22)
    // ==========================================

    LiquidCrystal_I2C lcd(0x27, 16, 2);

    // ==========================================
    // TIMING CONSTANTS (adjust to your robot)
    // ==========================================

    #define SOUND_CONFIRM_MS   500    // How long sound must persist before acting
    #define FORWARD_DRIVE_MS  3000    // How long the robot drives forward toward noise
    #define ALERT_DURATION_MS 5000    // How long the alert stays active

    // ==========================================
    // STATE MACHINE
    // ==========================================

    enum RobotState {
      IDLE,
      CONFIRMING_SOUND,
      MOVING_FORWARD,
      ALERTING
    };

    RobotState currentState = IDLE;

    unsigned long soundStartTime    = 0;
    unsigned long moveStartTime     = 0;
    unsigned long alertStartTime    = 0;

    // ==========================================
    // FUNCTION DECLARATIONS
    // ==========================================

    void moveForward();
    void stopMotors();
    int  measureDistance();
    void sendDataToBackend(int distance, bool motion, bool sound);
    void showLCD(String line1, String line2 = "");

    // ==========================================
    // SETUP
    // ==========================================

    void setup() {
      Serial.begin(115200);

      // Sensor inputs
      pinMode(SOUND_SENSOR_PIN, INPUT);
      pinMode(PIR_SENSOR_PIN,   INPUT);

      // Ultrasonic
      pinMode(TRIG_PIN, OUTPUT);
      pinMode(ECHO_PIN, INPUT);

      // Outputs
      pinMode(BUZZER_PIN, OUTPUT);
      pinMode(LED_PIN,    OUTPUT);

      // Motors
      pinMode(IN1, OUTPUT);
      pinMode(IN2, OUTPUT);
      pinMode(IN3, OUTPUT);
      pinMode(IN4, OUTPUT);

      // Safe initial state
      digitalWrite(BUZZER_PIN, LOW);
      digitalWrite(LED_PIN,    LOW);
      stopMotors();

      // LCD
      Wire.begin(21, 22);
      lcd.init();
      lcd.backlight();
      showLCD("Library Robot", "Initializing...");

      // WiFi
      WiFi.begin(ssid, password);
      Serial.print("Connecting to WiFi");
      int tries = 0;
      while (WiFi.status() != WL_CONNECTED && tries < 30) {
        delay(500);
        Serial.print(".");
        tries++;
      }

      if (WiFi.status() == WL_CONNECTED) {
        Serial.println("\nWiFi Connected! IP: " + WiFi.localIP().toString());
        showLCD("WiFi Connected", WiFi.localIP().toString());
      } else {
        Serial.println("\nWiFi FAILED. Running offline.");
        showLCD("WiFi Failed", "Offline Mode");
      }

      delay(2000);
      showLCD("Monitoring...", "Listening...");
      Serial.println("SYSTEM READY");
    }

    // ==========================================
    // LOOP
    // ==========================================

    void loop() {
      bool soundDetected  = digitalRead(SOUND_SENSOR_PIN) == HIGH;
      bool motionDetected = digitalRead(PIR_SENSOR_PIN)   == HIGH;

      // Debug log every 1 second
      static unsigned long lastLog = 0;
      if (millis() - lastLog > 1000) {
        Serial.printf("Sound: %d | Motion: %d | State: %d\n", soundDetected, motionDetected, currentState);
        lastLog = millis();
      }

      switch (currentState) {

        // ========================================
        // IDLE: Waiting for noise/motion
        // ========================================
        case IDLE:
          stopMotors();
          digitalWrite(LED_PIN, LOW);

          // Trigger if EITHER sound OR motion is detected
          if (soundDetected || motionDetected) {
            soundStartTime = millis();
            currentState   = CONFIRMING_SOUND;
            Serial.println("Possible disturbance - confirming...");
          }
          break;

        // ========================================
        // CONFIRMING: Noise must last > 500ms
        // ========================================
        case CONFIRMING_SOUND:
          if (!soundDetected && !motionDetected) {
            // False alarm - reset
            currentState = IDLE;
            Serial.println("False alarm - returning to IDLE.");
          } else if (millis() - soundStartTime >= SOUND_CONFIRM_MS) {
            // Confirmed! Move toward the source
            Serial.println("DISTURBANCE CONFIRMED - Moving forward!");
            showLCD("Sound Detected!", "Moving to area");
            moveForward();
            moveStartTime = millis();
            currentState  = MOVING_FORWARD;
          }
          break;

        // ========================================
        // MOVING: Drive forward for FORWARD_DRIVE_MS
        // Stop early if ultrasonic detects obstacle
        // ========================================
        case MOVING_FORWARD: {
          int dist = measureDistance();
          bool obstacleClose = (dist > 0 && dist < 20);
          bool timeExpired   = (millis() - moveStartTime >= FORWARD_DRIVE_MS);

          if (obstacleClose || timeExpired) {
            stopMotors();
            Serial.printf("Stopped. Dist: %dcm, TimeExpired: %d\n", dist, timeExpired);
            currentState  = ALERTING;
            alertStartTime = millis();

            // Immediately alert and send data
            showLCD("PLEASE", "MAINTAIN SILENCE");
            digitalWrite(LED_PIN, HIGH);

            // Buzzer beep pattern
            for (int i = 0; i < 3; i++) {
              digitalWrite(BUZZER_PIN, HIGH);
              delay(150);
              digitalWrite(BUZZER_PIN, LOW);
              delay(150);
            }

            // Send data to website
            sendDataToBackend(measureDistance(), motionDetected, true);
          }
          break;
        }

        // ========================================
        // ALERTING: Stay alert for ALERT_DURATION_MS
        // then reset to IDLE
        // ========================================
        case ALERTING:
          // Flash LED while alerting
          digitalWrite(LED_PIN, (millis() / 500) % 2);

          if (millis() - alertStartTime >= ALERT_DURATION_MS) {
            // Alert done - reset
            digitalWrite(LED_PIN,    LOW);
            digitalWrite(BUZZER_PIN, LOW);
            showLCD("Monitoring...", "Listening...");
            currentState = IDLE;
            Serial.println("Alert done - returning to IDLE.");
          }
          break;
      }

      delay(50); // Small delay for stability
    }

    // ==========================================
    // MOTOR FUNCTIONS
    // ==========================================

    void moveForward() {
      digitalWrite(IN1, HIGH);
      digitalWrite(IN2, LOW);
      digitalWrite(IN3, HIGH);
      digitalWrite(IN4, LOW);
    }

    void stopMotors() {
      digitalWrite(IN1, LOW);
      digitalWrite(IN2, LOW);
      digitalWrite(IN3, LOW);
      digitalWrite(IN4, LOW);
    }

    // ==========================================
    // ULTRASONIC DISTANCE
    // ==========================================

    int measureDistance() {
      digitalWrite(TRIG_PIN, LOW);
      delayMicroseconds(2);
      digitalWrite(TRIG_PIN, HIGH);
      delayMicroseconds(10);
      digitalWrite(TRIG_PIN, LOW);

      long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout
      if (duration == 0) return 0;
      return (int)(duration * 0.034 / 2);
    }

    // ==========================================
    // LCD HELPER
    // ==========================================

    void showLCD(String line1, String line2) {
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print(line1.substring(0, 16)); // Truncate to 16 chars
      if (line2 != "") {
        lcd.setCursor(0, 1);
        lcd.print(line2.substring(0, 16));
      }
    }

    // ==========================================
    // SEND DATA TO NODE.JS BACKEND
    // ==========================================

    void sendDataToBackend(int distance, bool motion, bool sound) {
      if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[HTTP] WiFi not connected. Skipping data send.");
        return;
      }

      WiFiClient client;
      HTTPClient http;

      http.begin(client, serverName);
      http.addHeader("Content-Type", "application/json");
      http.setTimeout(5000); // 5 second timeout

      StaticJsonDocument<256> doc;
      doc["zone"]     = zoneName;
      doc["sound"]    = sound ? 85 : 0;   // 85dB when sound detected, 0 when idle
      doc["motion"]   = motion;
      doc["distance"] = distance;

      String jsonPayload;
      serializeJson(doc, jsonPayload);

      Serial.println("[HTTP] Sending: " + jsonPayload);

      int httpCode = http.POST(jsonPayload);

      if (httpCode > 0) {
        Serial.println("[HTTP] Response: " + String(httpCode));
      } else {
        Serial.println("[HTTP] Error: " + String(httpCode) + " - " + http.errorToString(httpCode));
      }

      http.end();
    }