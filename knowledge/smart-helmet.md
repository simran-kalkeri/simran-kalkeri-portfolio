---
id: smart-helmet
title: Smart Helmet System
visibility: public
repository: https://github.com/simran-kalkeri/smart-helmet-system
status: complete
---

# Smart Helmet System

## Summary
The Smart Helmet System is an IoT accident-detection project built as an IoT course project. An ESP32 microcontroller with an MPU6050 motion sensor watches for crash-like impacts, gives the rider a 10-second window to cancel with a button, and if nobody cancels, the event is logged as high severity and an emergency email with GPS coordinates is sent. Around the helmet it has a Node.js server, a React Native (Expo) phone app that supplies GPS and can act as a sensor, a Next.js web dashboard, and a Python/TensorFlow pipeline that trains a small neural network that runs on the ESP32 with TensorFlow Lite Micro.

## Why Simran built it
Simran built the Smart Helmet System as an IoT course project around a simple safety gap: a rider who is badly hurt after a motorcycle or scooter crash may not be able to call for help, and nobody may know where they are. She wanted the project to show a complete IoT system working end to end, from on-device crash detection with a small neural network on an ESP32 to MQTT messaging, a phone app that supplies GPS, a server that sends emergency emails and a web dashboard, with a cancel window that keeps the rider in control.

## The problem
The Smart Helmet System targets a simple safety gap: after a motorcycle or scooter crash, a rider who is unconscious or badly hurt may not be able to call for help, and nobody may know where they are. Detecting a crash automatically is hard because normal riding produces bumps, potholes, sudden braking and head movements that can look like an impact to an accelerometer. Too sensitive and the system spams false alarms; too strict and it misses real crashes. The project handles this in two ways: a detector that tries to separate real impacts from ordinary motion, and a human-in-the-loop cancel window so a conscious rider can stop a false alarm before anyone is contacted.

## How it works
The Smart Helmet System's main path, with the ESP32 helmet and the phone app working together, is:

1. The ESP32 reads the MPU6050 accelerometer and gyroscope continuously. The ML detector samples at 50 Hz into a 100-sample (2-second) ring buffer.
2. Every 5 new samples (100 ms) the firmware normalizes the window with the training scaler and runs the TensorFlow Lite Micro model, which outputs a crash probability.
3. A crash is reported only when the probability is at least 0.80 for 2 inferences in a row and the window also contains a real impact (the largest jump in acceleration magnitude from the window mean must be at least 0.75 sensor units). If the model fails to load, a threshold detector is used instead.
4. On a crash the firmware's state machine moves from MONITOR to PENDING, turns the LED on, and publishes an `ACCIDENT_PENDING` message to the MQTT topic `helmet/H001/event`.
5. The phone app, subscribed to `helmet/+/event`, shows the alert and, if the event came from the ESP32, publishes its own `ACCIDENT_PENDING` with the phone's GPS location. The server caches that location per helmet.
6. The rider has 10 seconds. Pressing the helmet's button publishes `CRASH_CANCELLED` (reason `USER_OVERRIDE`) and the server logs a low-severity, cancelled event.
7. If the window expires, the ESP32 publishes `CRASH_CONFIRMED` with g-force, tilt and x/y/z acceleration. The server merges this with the cached location, logs a high-severity event, and sends an emergency email if a location is available.
8. Events are written to a JSON log file and, if enabled, to MongoDB. The dashboard reads that log to show alerts, history and analytics.

The phone can also trigger the flow: its own detector publishes `ACCIDENT_PENDING` (with location) over MQTT, the ESP32 receives it and enters the same PENDING state, and the cancel or timeout decision is still made on the helmet. The app code notes that only the ESP32 cancels or times out in this mode.

## Architecture
The Smart Helmet System has five components that communicate over MQTT, Socket.IO WebSockets and HTTP:

- ESP32 firmware (`SmartHelmet/`, Arduino C++): MPU6050 driver over I2C (SDA GPIO 21, SCL GPIO 22), ML crash detector (`ml_crash_detector.cpp`), fallback threshold detector (`crash_detector.cpp`), a state machine, a cancel button on GPIO 26 with pull-up, the LED on GPIO 2, an MQTT client (PubSubClient), and a serial data logger used to collect training data.
- MQTT broker: the public HiveMQ broker. The ESP32 and server use plain MQTT; the phone uses MQTT over WebSockets. All events go on `helmet/<id>/event` (the code uses helmet ID H001).
- Server (`helmet-server/`, Node.js, Express, Socket.IO): subscribes to `helmet/+/event` with QoS 1, caches pending-event data per helmet, classifies and logs events, sends email with Nodemailer, and serves REST endpoints (`/api/accidents`, `/api/sensor-data`, `/api/location`, `/api/qr-code`). It shows a QR code and broadcasts its address over UDP (port 45454, every 3 seconds) so the phone app can find it on the local network. It also relays live `sensor_data` and `location_update` messages from the phone to other WebSocket clients.
- Phone app (`helmet-sensor-app/`, Expo SDK 54, React Native 0.81, TypeScript): reads the phone accelerometer and gyroscope at 10 Hz, tracks GPS, connects to the server by auto-discovery, QR scan or a typed URL, streams sensor data, publishes MQTT events, and shows a live map and cancel UI.
- Dashboard (`smart-helmet-dashboard/`, Next.js 16, React 19): live monitoring page, alerts, history, analytics, map, notifications and settings. Its API routes read the server's `logs/accidents.json` from the same machine.
- ML training (`ml-data/`, Python): `data_collector.py` records labelled sensor sessions from the ESP32 over serial at 115200 baud, a Colab notebook trains the model, and `make_tflm_model.py` converts it for TensorFlow Lite Micro.

## Key design decisions
The Smart Helmet System made these design choices, as seen in the code:

- On-device detection instead of server-side detection. The crash decision and the cancel timer run on the ESP32, so the cancel window works even if the network is slow. The server only reacts to the result.
- A cancel window before escalation. A 10-second window (`CANCEL_WINDOW_MS = 10000`) separates "impact detected" from "emergency". A cancelled event is still logged (as low severity) so false alarms are visible rather than hidden.
- ML with a safety gate. The model alone could fire on a helmet lying still or on smooth motion, so the firmware requires two consecutive high-probability inferences and a real impact spike in the same window. Firing on one inference was avoided to reduce false positives.
- A threshold fallback. If the TFLite model fails to load or has the wrong input shape, the firmware falls back to a confidence-score threshold detector rather than running with no detection.
- MQTT for the helmet link. MQTT is lightweight for a microcontroller and lets the ESP32, phone and server all subscribe to the same topic, with a wildcard (`helmet/+/event`) so the server can handle multiple helmet IDs.
- Phone as the GPS source. The ESP32 build has no GPS module, so location comes from the phone, which publishes it when it sees an ESP32 `ACCIDENT_PENDING`. The server caches it and attaches it to the confirmed event.
- File log first, MongoDB optional. Every event is always appended to `logs/accidents.json`; MongoDB is used only if `USE_MONGODB=true`, and the server falls back to the file if MongoDB fails. This keeps a demo working with no database.
- Float model for TFLite Micro. The notebook's default optimization stored the second Conv1D layer's weights as int8 with float inputs ("hybrid" quantization), which TFLite Micro cannot run. `make_tflm_model.py` dequantizes those weights back to float32, producing a model of about 16 KB that fits a 24 KB tensor arena.

## Results and evaluation
The Smart Helmet System is exercised with manual test scenarios described in the README: dropping a phone onto a soft surface from about 30 cm, quickly tilting the phone, pressing the cancel button, letting the 10-second timer expire, and shaking or dropping the helmet to check that the LED turns on and MQTT messages are published.

- The training notebook (`ml-data/Smart_Helmet_ML_Training.ipynb`) reports test accuracy on a held-out 20% split when it is run.
- The firmware can print the model probability and inference time on every run (`ML_DEBUG 1`).


## Tech stack
The Smart Helmet System uses:
- ESP32 with Arduino IDE (ESP32 Arduino core 3.x) and C++ for the helmet firmware.
- MPU6050 6-axis IMU over I2C (Wire.h) for acceleration and rotation.
- PubSubClient and WiFi.h for MQTT over Wi-Fi on the ESP32.
- TensorFlow Lite Micro (bundled with the ESP32 Arduino core 3.x) for on-device inference.
- Python, TensorFlow/Keras, scikit-learn (StandardScaler, train/test split), pandas and NumPy for training; pyserial for data collection; the `tflite` package for the TFLM conversion script.
- HiveMQ public MQTT broker for messaging.
- Node.js 18+, Express 5, Socket.IO 4, MQTT.js, Mongoose 8 (optional MongoDB), Nodemailer 7, QRCode and dotenv for the server.
- Expo SDK 54, React Native 0.81, TypeScript, expo-sensors, expo-location, socket.io-client and an MQTT client for the phone app.
- Next.js 16, React 19, TypeScript, Leaflet and react-leaflet (OpenStreetMap tiles), Chart.js, Lucide icons and React Hot Toast for the dashboard.

## Challenges
The hardest part of building the Smart Helmet System was running the trained model on the ESP32, since the converted model used hybrid int8 weights that TensorFlow Lite Micro cannot run, which was solved by a script that patches the flatbuffer with float32 weights and writes an aligned C header for the firmware. The Smart Helmet System's code shows a few problems that were addressed:

- Running the model on a microcontroller. The converted model used hybrid int8 weights that TensorFlow Lite Micro has no kernels for. The fix was a script that patches the flatbuffer, appending float32 weights and repointing the buffer, and writes a 16-byte-aligned C header for the firmware.
- False triggers while idle or right after an alert. The ML detector adds an impact gate and a two-hit rule, and the detector is reset immediately on entering PENDING so readings during the alert do not pile up into another alert. The state machine also waits 500 ms after any state change before checking again, and the threshold detector has a 3-second cooldown.
- Duplicate alerts from the phone. The phone detector locks after one alert and has a 30-second cooldown, and the server ignores repeat `accident_detected` messages from the same client within 30 seconds.
- No GPS on the helmet. Location had to come from the phone and be merged with the helmet's confirmed event on the server through a per-helmet cache.

## Next steps
Next steps for the Smart Helmet System, as listed in the README, include adding user login, SMS (Twilio) and Telegram alerts, geofencing, emergency services integration, ride analytics, an offline mode, and running the ML model on the phone.

## Links
- Repository: https://github.com/simran-kalkeri/smart-helmet-system
- Firmware: `SmartHelmet/` in the repository (thresholds in `SmartHelmet/config.h`)
- ML training notebook: `ml-data/Smart_Helmet_ML_Training.ipynb`
- Server, app and dashboard: `helmet-server/`, `helmet-sensor-app/`, `smart-helmet-dashboard/`

## Frequently asked questions
**What is the Smart Helmet System?**
An IoT course project that detects possible crashes using an ESP32 and an MPU6050 motion sensor in a helmet, gives the rider 10 seconds to cancel, and sends an emergency email with GPS location if they do not.

**How is a crash detected?**
On the ESP32, a small 1D convolutional neural network looks at the last 2 seconds of accelerometer and gyroscope data (100 samples at 50 Hz) every 100 ms. It reports a crash only if the crash probability is at least 0.80 on two consecutive runs and the window contains a real impact spike. If the model cannot load, a threshold detector based on g-force and tilt is used instead.

**What thresholds are used?**
In `config.h`: ML probability 0.80, 2 consecutive hits, inference every 5 samples, impact gate 0.75, and a 10,000 ms cancel window. The fallback threshold detector uses 4.5 g for a crash, 3.5 g as an immediate hard impact (any reading above 3.5 g triggers at once), 60 degrees tilt, a trigger confidence of 0.7 and a 3-second cooldown. The phone app's detector uses 2.0 g, 3.5 g and 60 degrees with a 30-second cooldown.

**How does the fallback threshold detector score a crash?**
It keeps a confidence value that decays by 0.85 each reading. G-force above 4.5 g adds 0.4, pitch or roll above 60 degrees adds 0.4, and g-force above 3.5 g sets confidence to 1.0. A crash is flagged when confidence reaches 0.7.

**What happens after a crash is detected?**
The helmet LED turns on and an `ACCIDENT_PENDING` message goes out over MQTT. The rider has 10 seconds to press the helmet button. If they press it, `CRASH_CANCELLED` is published and the event is logged as low severity. If not, `CRASH_CONFIRMED` is published, the server logs it as high severity and emails an emergency contact.

**What is in the emergency email?**
The time (in IST), impact force in g, helmet tilt, severity, whether the helmet or phone detected it, latitude and longitude, and a Google Maps link to the location.

**Where does the GPS location come from?**
From the phone app. The helmet has no GPS module, so when the phone sees an ESP32 `ACCIDENT_PENDING` message it publishes its location, and the server attaches it to the confirmed crash.

**What do the MQTT messages look like?**
They are JSON on topic `helmet/H001/event` with a `type` field: `ACCIDENT_PENDING` (helmet ID, source, timestamp, and from the phone also location and telemetry), `CRASH_CANCELLED` (reason `USER_OVERRIDE`), and `CRASH_CONFIRMED` (g-force, tilt, x/y/z acceleration, and `cancelWindow: EXPIRED`).

**What does the dashboard show?**
A live page with g-force, tilt, location and pop-up notices for helmet events; an alerts page with filters (all, active, high, low), alerts marked active for 24 hours, and CSV export; an event history table with impact and whether an alert was sent or cancelled; a 10-day analytics chart of high and low severity events; a Leaflet map; a notifications page; and a dark/light theme. It also has a "Simulate Accident" button that runs a 10-second SOS countdown.

**What does the CSV export contain?**
ID, rider name, helmet ID, timestamp, location, latitude, longitude, severity, whether it was cancelled, and whether it is still active.

**How was the ML model trained?**
Sensor sessions were recorded from the ESP32 over serial and labelled. The notebook cuts them into 100-sample windows with 50% overlap, standardizes the 6 features, splits 80/20, and trains a network of two Conv1D layers (16 and 32 filters), pooling, a 16-unit dense layer with dropout and a sigmoid output for 50 epochs. It is converted to TensorFlow Lite and then to a float model for TensorFlow Lite Micro.

**Where are events stored?**
Always in a JSON file on the server (`logs/accidents.json`), and also in MongoDB if it is enabled. If MongoDB fails, the server keeps using the file.

**How does the phone app find the server?**
The server broadcasts its address over UDP on the local network every 3 seconds and shows a QR code. The app can auto-discover it, scan the QR code, or take a typed URL, and remembers the last working address.