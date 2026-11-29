# VoiceYatra

**VoiceYatra** is a voice-first, multilingual travel booking Progressive Web App (PWA) for simulated train and flight reservations across **English**, **Hindi**, **Bengali**, and **Tamil**.

Built with a React + TypeScript chat interface and a Node.js / Express backend backed by SQLite, VoiceYatra combines a deterministic booking state machine, local-first intent parsing with optional **Google Gemini** structured extraction, and **Sarvam AI** speech recognition/synthesis (with automatic browser speech fallback).

---

## Features

- **Chat-First Voice Interface:** Full-viewport chat layout with compact bubbles, auto-scroll, quick-reply chips, and a fixed bottom microphone bar.
- **Multilingual Support:** Seamless switching between English (`en`), Hindi (`hi`), Bengali (`bn`), and Tamil (`ta`), including localized spoken dates, fares, and cached offline prompt audio.
- **Hybrid AI Understanding:** Deterministic local parser runs first for low latency and offline resilience; Google Gemini (`@google/genai`) handles ambiguous or phrasing-sensitive turns with Zod-validated tool calls and automatic quota fallback.
- **Speech Pipeline:** Sarvam AI STT/TTS integration with automatic fallback to browser Web Speech APIs and pre-cached offline audio clips.
- **Simulated Checkout & Digital Boarding Pass:**
  - 5-minute payment countdown timer with `"Session Expired"` recovery and session restart.
  - Itemized fare breakdown (Base Fare, Taxes, Convenience Fee).
  - Simulated UPI flow (regex validation + 3-second pending state) and Card flow (real-time Luhn validation + OTP verification).
  - Digital boarding pass (`VY-TEST-*` PNR), downloadable receipts, booking history, and cancellation.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend:** Node.js (`node:sqlite`), Express, Zod, Multer
- **AI & Speech:** Google Gemini (`@google/genai`), Sarvam AI (STT & TTS), Web Speech API fallback
- **Infrastructure:** Docker, Docker Compose, Nginx

---

## Prerequisites

- **For Docker setup:** [Docker](https://docs.docker.com/get-docker/) and Docker Compose
- **For local npm setup:** Node.js v22+ (with built-in `node:sqlite` support) and `npm`
- **API Keys (Optional for typed/demo mode):**
  - `GEMINI_API_KEY` — Enables Gemini structured trip extraction
  - `SARVAM_API_KEY` — Enables Sarvam AI speech-to-text and text-to-speech

> **Note:** No API keys are required to run and test the full typed booking and simulated payment flow. Without keys, the app uses the local parser and browser speech fallback.

---

## Quick Start (Docker)

Start both the React/Nginx client and Node/Express server with a single command:

1. **Optional:** Copy the environment template if you want to add API keys:
   ```bash
   cp .env.example .env
   ```
2. **Build and start the containers:**
   ```bash
   docker-compose up --build
   ```
   *(Or `docker compose up --build` on Docker Compose v2)*
3. Open **http://localhost:5173** in your browser.
   - Client (Nginx): `http://localhost:5173` (proxies `/api/*` to the server)
   - Server (Express): `http://localhost:3001`
   - SQLite data persists in the `voiceyatra-data` Docker volume.

---

## Local Setup (Standard npm)

1. **Install dependencies:**
   ```bash
   npm ci
   ```
2. **Optional:** Configure environment variables:
   ```bash
   cp .env.example server/.env
   ```
3. **Run in development mode:**
   ```bash
   npm run dev
   ```
   - Vite client: **http://localhost:5173**
   - Express API: **http://localhost:3001**

4. **Or run the combined production demo:**
   ```bash
   npm run start:demo
   ```
   Rebuilds both workspaces and serves the compiled client + API together on **http://localhost:4173**.

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template:

| Variable | Description | Default / Example |
| --- | --- | --- |
| `PORT` | Express server port | `3001` |
| `DATABASE_PATH` | SQLite database file path | `server/data/voiceyatra.db` |
| `AUTH_SECRET` | Secret for signing auth tokens (32+ chars in prod) | Ephemeral in dev |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | Localhost defaults |
| `GEMINI_ENABLED` | Enable/disable Gemini interpreter | `true` |
| `GEMINI_API_KEY` | Google AI Studio API key | *(optional)* |
| `GEMINI_MODEL` | Gemini model ID | `gemini-2.5-flash-lite` |
| `GEMINI_SESSION_CALL_CAP` | Max Gemini requests per session | `12` |
| `SARVAM_API_KEY` | Sarvam AI API key for STT/TTS | *(optional)* |
| `STT_PROVIDER` | `sarvam` or `webspeech` | `sarvam` |
| `TTS_PROVIDER` | `sarvam` or `browser` | `sarvam` |
| `SARVAM_STT_MODEL` | Sarvam STT model | `saaras:v4` |
| `SARVAM_TTS_MODEL` | Sarvam TTS model | `bulbul:v3` |
| `SARVAM_TTS_SPEAKER` | Sarvam TTS voice | `priya` |

---

## Simulated Payment Testing

Checkout is fully simulated and processes no real money:
- **UPI:** Enter any valid UPI handle (e.g. `user@upi`, `success@demo`, `fail@demo`, or `timeout@demo`).
- **Card:** Use test card `4111 1111 1111 1111` (or any Luhn-valid card number) with demo OTP `123456`. Card `4000 0000 0000 0002` simulates a decline.

---

## Scripts & Verification

```bash
npm test                     # Run automated server, state-machine, and payment tests
npm run build                # Build client and server production bundles
node tests/browser-baseline.mjs
node tests/payment-matrix.mjs
```

See [DEMO.md](DEMO.md) for multilingual demo phrases and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Render deployment instructions.
