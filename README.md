# IoT Climate Monitoring System 🌡️🌐

An end-to-end IoT system that measures temperature and humidity with an ESP32, stores the readings in the cloud and shows them on a Hebrew (RTL) dashboard that can be installed as an app and sends alerts when a reading crosses a threshold you set.

```
DHT22 → ESP32 ──HTTPS (verified certificate, API key)──→ Express API (Render) ──→ MongoDB Atlas
                                                              │
                                     React dashboard / installable app (Vercel) ←── Web Push alerts
```

## Features

- **Live dashboard, styled as a newspaper weather page**: the current reading with a plain-Hebrew summary of the last hour's trend, the day's highs and lows, a trend chart for 24 hours, 7 days, 30 days or a custom date range, and a sensor-offline indicator. Day and night editions (automatic by the device setting, or chosen by hand).
- **Threshold alerts**: set minimum and maximum temperature and humidity. The server opens an alert when a reading crosses a threshold and closes it once the value is back inside by a margin (0.5°C or 2% humidity), so a value hovering at the threshold does not flood you. A "sensor offline" alert opens after 25 minutes without data.
- **Alerts in the dashboard**: a "breaking news" strip while alerts are active, an alerts page with a "seen" button and the alert log, threshold lines on the chart, and a system notification when an alert starts while the dashboard is open.
- **Installable app (PWA) with push notifications**: install the dashboard on a phone or computer and get system notifications even when it is closed. On iPhone this needs iOS 16.4+ and the app added to the Home Screen.
- **Owner login**: anyone with the link can view; changing thresholds, acknowledging alerts and subscribing devices need the admin password.
- **Reliable firmware**: retries failed sensor reads and uploads, reconnects WiFi, waits for the server to wake up, and verifies the server's TLS certificate.

## Security

- **Device authentication**: the ESP32 sends a shared key in `X-API-KEY`, compared in constant time.
- **Verified HTTPS from the device**: the firmware checks the server certificate against bundled root CAs (`ESP32_code/main/config.h`), so the key cannot be captured by impersonating the server.
- **Owner authentication**: password login returns a signed token (JWT, 30 days) required for every write.
- **Input validation**: strict number parsing and range checks for readings, dates and thresholds; invalid input gets a 400 response, never a 500 or a stack trace.
- **HTTP hardening**: `helmet` security headers, CORS restricted to the dashboard origins, a 10 kB body limit.
- **Rate limiting**: `express-rate-limit` on all routes, with tighter limits on sensor uploads and login.

## Tech stack

- **Hardware**: ESP32, DHT22 (pin 16), DHTesp library.
- **Backend**: Node.js, Express 5, Mongoose (MongoDB Atlas), web-push, jsonwebtoken, helmet, express-rate-limit.
- **Frontend**: React 19, Vite, Recharts, service worker and web app manifest.
- **DevOps**: GitHub Actions (tests, lint, build), Render (backend), Vercel (frontend).

## Running locally

### Backend
```bash
cd backend
npm install
cp .env.example .env      # fill in the values
npm start                 # http://localhost:3000
npm test                  # unit and API tests
```

Environment variables (see `backend/.env.example`):

| Name | Required | Purpose |
|------|----------|---------|
| `MONGO_URI` | yes | MongoDB connection string |
| `SECRET_API_KEY` | yes | Key the ESP32 sends in `X-API-KEY` |
| `ALLOWED_ORIGINS` | yes | Comma-separated dashboard origins for CORS |
| `ADMIN_PASSWORD` | for login | Owner password for the dashboard |
| `JWT_SECRET` | for login | 32+ random characters used to sign login tokens |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | for push | Web Push keys (`npx web-push generate-vapid-keys`) and a contact URL |
| `NODE_ENV` | on Render | `production` |

### Frontend
```bash
cd frontend
npm install
echo VITE_API_URL=http://localhost:3000 > .env.local   # optional; defaults to the Render backend
npm run dev
```

### ESP32
1. Create `ESP32_code/main/secrets.h` (git ignores it):
   ```cpp
   #define SECRET_SSID "your-wifi"
   #define SECRET_PASS "your-wifi-password"
   #define SECRET_API_KEY "same value as SECRET_API_KEY on the server"
   ```
2. Install the **DHT sensor library for ESPx** library and the ESP32 board package, then upload `ESP32_code/main/main.ino`.
3. The server address and trusted root certificates are in `config.h`.

## API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/update-sensor` | API key | `{ temperature, humidity }` from the ESP32 |
| GET | `/api/status` | – | Latest reading, online state, thresholds, active alerts |
| GET | `/api/history?range=24h\|7d\|30d` or `?start=ISO&end=ISO` | – | Readings (averaged into buckets for long ranges) and exact min/max |
| GET | `/api/alerts` | – | Last 50 alerts |
| GET / PUT | `/api/settings` | PUT: owner | Alert thresholds |
| POST | `/api/login` | – | `{ password }` → `{ token }` |
| POST | `/api/alerts/:id/ack` | owner | Mark an alert as seen |
| POST | `/api/push/subscribe`, `/api/push/unsubscribe` | owner | Register this device for push alerts |
| GET | `/health` | – | Health check |

## Deploying

`deploy.ps1` runs the backend tests, the frontend lint and build, shows the files to be committed and asks for confirmation before committing and pushing. Pushing to `main` deploys to Render and Vercel.

To keep the free Render instance awake for the offline check, point an external monitor (for example cron-job.org) at `/health` every 10 minutes.
