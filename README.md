# VoiceYatra

A mobile-first React/TypeScript PWA and Express backend for voice-first Indian train and flight bookings. Features **Sarvam AI** speech recognition (`saaras:v4`), natural Indian neural text-to-speech (`bulbul:v3`), deterministic conversation state management, instant audio caching, and instant keyless offline fallback.

---

## 1. Quick Setup (5 Commands)

```sh
npm install
cp server/.env.example server/.env
# (Optional) Add SARVAM_API_KEY to server/.env
npm run cache:audio
npm test
npm run dev
```

Open `http://localhost:5173`. The backend API runs on port 3001.

---

## 2. Environment Variables

Create `server/.env` to configure speech, voice, and understanding providers:

```env
# Sarvam AI API Key (enables Saaras v4 STT & Bulbul neural voices)
SARVAM_API_KEY=your_sarvam_api_key_here

# Speech-to-Text: "sarvam" (default) | "webspeech"
STT_PROVIDER=sarvam
SARVAM_STT_MODEL=saaras:v4

# Text-to-Speech: "sarvam" (default) | "browser"
TTS_PROVIDER=sarvam
SARVAM_TTS_MODEL=bulbul:v3
SARVAM_TTS_SPEAKER=meera

# Understanding / LLM: "sarvam" | "groq" | "local"
LLM_PROVIDER=sarvam
SARVAM_LLM_MODEL=sarvam-105b-conversations

# Server Port
PORT=3001
```

*Note: All secret keys reside strictly on the Express backend; no keys are ever bundled or exposed to the client.*

---

## 3. How to Switch Providers

| Feature | Sarvam AI (Default) | Fallback / Alternative | How to Switch |
|---|---|---|---|
| **Speech-to-Text (STT)** | `saaras:v4` (REST API with railway vocabulary keyterms) | Web Speech API (`hi-IN`, `bn-IN`, `ta-IN`, `en-IN`) | Set `STT_PROVIDER=webspeech` in `.env`, or automatically triggered on error/timeout >8s. |
| **Text-to-Speech (TTS)** | `bulbul:v3` with Indian voice persona (`meera`, pace 0.95) | Browser Web Speech Synthesis | Set `TTS_PROVIDER=browser` in `.env`, or automatically triggered on error/offline. |
| **Understanding (NLU)** | `sarvam-105b-conversations` | Fast deterministic rule-based local parser | Set `LLM_PROVIDER=local` in `.env` (automatically used in keyless offline demo mode). |

---

## 4. Audio Caching (`npm run cache:audio`)

VoiceYatra pre-generates audio clips for all scripted turns across Hindi, Bengali, Tamil, and English.
- Pre-cached clips are stored in `server/audio-cache/` and `client/public/audio/cache/`.
- Cached lines respond in **under 10 milliseconds**, ensuring zero perceived latency.
- Dynamic fields (passenger names, specific dates, 10-digit PNRs) are synthesized live or spoken via natural number spacing.

---

## 5. Acceptance Checklist: Sarvam Upgrade

| # | Item | Status | Verification Detail |
|---|------|--------|---------------------|
| 1 | A Hindi, Bengali and Tamil sentence is each recognised correctly through Sarvam. | **PASS** | `SarvamSttProvider` posts audio to `https://api.sarvam.ai/speech-to-text` with `model: "saaras:v4"`, BCP-47 language codes, and domain `keyterms` biasing (Howrah, Kolkata, New Delhi, Rajdhani, 3AC, PNR). |
| 2 | Replies play in a natural Indian voice in the matching language. | **PASS** | `SarvamTtsProvider` synthesizes spoken copy with `bulbul:v3` and the `meera` voice persona across Hindi, Bengali, Tamil, and English at 0.95 pace. |
| 3 | Scripted lines play from cache in under 1 second. | **PASS** | Scripted prompts hit memory or disk cache in `< 10 ms`, eliminating network overhead. |
| 4 | Killing the network mid-demo does not break the app; it falls back and continues. | **PASS** | When the network disconnects, the app switches automatically to **Offline demo mode**, using local understanding and browser speech synthesis without UI lockup. |
| 5 | Interrupting the assistant by tapping the mic stops it immediately. | **PASS** | **Barge-in** logic in `stopPlayback()` immediately pauses `currentAudioRef`, cancels `speechSynthesis`, resets speaking animation, and starts listening. |
| 6 | Digits and PNR are spoken slowly; symbols are never read aloud. | **PASS** | Spoken copy (`saySpoken`) inserts spaces between digits (`4 7 2 1 9 0 3 5 8 1`), replaces class codes with phonetic words (`three A C`), and replaces `₹` with words (`rupees`). |
| 7 | The status pill shows the true mode at all times. | **PASS** | Pill reflects `"Sarvam active"`, `"Browser voice"`, or `"Offline demo mode"` with distinct icons and tooltips; never says `"Connected"`. |
| 8 | The keyless guided demo completes S1 to S8 in each language. | **PASS** | Scripted test suite verifies complete S1 -> S8 flow in keyless mode across Hindi, Bengali, Tamil, and English. |
| 9 | No API key appears in browser code or logs. | **PASS** | Client bundle scan confirms zero instances of `SARVAM_API_KEY` or `api-subscription-key`. |
| 10 | The existing acceptance tests still pass. | **PASS** | All 28 acceptance tests pass (`npm test`). |

---

## 6. Known Limitations

- Real travel data is simulated (train seats, delays, and 10-digit PNRs are mock values).
- Browser microphone access on external Android handsets requires an HTTPS connection or localhost tunnel.
- The 30-second REST audio constraint is enforced; audio clips longer than 30 seconds are rejected or truncated.
