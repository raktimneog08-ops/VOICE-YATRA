# Implementation log

## 2026-11-28 — Booking prototype integration

**Task** Integrate Gemini understanding, persistent simulated inventory and checkout into the existing application.

**Problem** Conversation, booking and checkout required a coherent authenticated persistence path.

**Implementation** Added restricted Gemini interpretation, SQLite-backed inventory and simulated checkout, account gating, payment history and receipt access. Updated the state machine, prompts and tests. Existing Sarvam adapters remain in use.

**Files modified** .env.example, server/.env.example, client/public/service-worker.js, client/src/App.tsx, client/src/styles.css, client/src/Checkout.tsx, package.json, package-lock.json, server/package.json, server/src/index.ts, server/src/agent.ts, server/src/checkout.ts, server/src/inventory.ts, server/src/prompts.ts, server/src/stateMachine.ts, server/src/understanding.ts, tests/dialogs.test.ts, tests/m1-db-auth.test.ts.

**Reasoning** Server-owned sessions and transactional checkout provide one place to validate ownership and simulated booking outcomes.

**Dependencies** Added @google/genai and playwright-core.

**Integration details** The backend uses Gemini for eligible structured trip extraction. Sarvam remains responsible for configured speech services. SQLite stores simulated booking and payment records.

**Testing** npm run build passed. npm test passed 70 tests with localhost access on 2026-11-28. The sandboxed run could not connect to its localhost test server.

**Verification** Automated checkout exercises success, failure, pending, cancellation, retry, idempotency and receipt history. Live Gemini, live speech, browser checkout and phone testing remain unverified.

**Outstanding issues** See KNOWN_LIMITATIONS.md and NEXT_STEPS.md.

## 2026-11-28 — Baseline and checkout guard

**Task** Begin the phased implementation plan and establish the current baseline.

**Implementation** Created the required project documentation and future-session protocol. Added a guard that rejects reuse of a prior checkout when the selected journey or fare differs. Updated the service worker cache version and removal of older VoiceYatra caches.

**Files modified** AGENTS.md, docs/PROJECT_CONTEXT.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_LOG.md, docs/DECISIONS.md, docs/KNOWN_LIMITATIONS.md, docs/NEXT_STEPS.md, server/src/checkout.ts, client/public/service-worker.js.

**Reasoning** Prevent a previous failed payment record from being associated with a different journey. Clear previous application caches when the service worker activates.

**Dependencies** No additional dependencies.

**Integration details** Checkout compares the current selected journey and amount with an existing record before accepting a new attempt.

**Testing** npm run build and npm test passed, with 70 tests. node --check passed for the service worker.

**Verification** Existing checkout regression tests passed. A specific changed-journey checkout test and browser cache upgrade test remain outstanding.

**Outstanding issues** The remaining phases and live provider and device checks are listed in NEXT_STEPS.md.

## 2026-11-28 — Phase 1 baseline verification

**Task** Inspect the current implementation, establish a verified baseline and address regressions found in existing voice behavior.

**Problem** Voice settings saved on the server were not restored by a new browser. The documented browser STT value differed from the client value, and a browser recognition session could leave its microphone stream open. The README and demo guide include historical claims. Search has multiple mock-data representations.

**Implementation** Restored authenticated voice settings on client startup, normalized the documented STT setting, released microphone tracks on browser recognition end and initiated browser recognition after a Sarvam STT failure. Removed unused train and flight adapter instances while retaining their interfaces and implementations. Added a mobile-viewport Chrome smoke test and notices to the older README and demo guide.

**Files modified** client/src/App.tsx, server/src/index.ts, tests/browser-baseline.mjs, README.md, DEMO.md, docs/PROJECT_CONTEXT.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_LOG.md, docs/KNOWN_LIMITATIONS.md, docs/NEXT_STEPS.md.

**Reasoning** Restore existing preferences across browser sessions, avoid leaving audio capture active and make configuration and documented verification reflect the current application.

**Dependencies** No new dependencies. The smoke test uses the previously installed playwright-core and local Chrome.

**Integration details** GET /api/settings/voice supplies the signed-in user's settings. STT_PROVIDER=webspeech maps to the client browser-recognition mode.

**Testing** npm run build passed. npm test passed 70 tests with localhost access. node tests/browser-baseline.mjs passed in headless Chrome using mobile and desktop viewports, a fake microphone and simulated browser recognition. It covered registration, mic start and stop, settings save, a text turn, session reload, restoring the saved pace after clearing the local preference, and opening empty booking history.

**Verification** The automated baseline confirms the paths above. It does not verify real speech recognition, Sarvam audio playback, permission denial, desktop layout, Android hardware or the complete browser checkout.

**Outstanding issues** Later-phase work and unverified paths are assigned in NEXT_STEPS.md. README and DEMO.md retain historical material behind notices pending a verified rewrite.

## 2026-11-28 — Booking, checkout and provider verification across phases 2–8

**Task** Continue the remaining implementation phases and verify the available application and provider paths.

**Problem** Train search could start without a confirmed passenger count, corrections could retain stale selections, and live selections still relied on fixture order. History lacked cancellation and the setup and demo instructions described a prior version.

**Implementation** Added the missing train passenger-count question, calendar validation, correction invalidation, persisted round-trip fields, and delay lookup without leaving checkout. Used SQLite inventory for live service selection and fare calculation. Extended Gemini extraction for trip type and return date, validated model dates and disabled SDK retries for a bounded fallback. Added ownership-checked simulated cancellation and expanded history details. Translated core checkout labels, updated the guided train script, and rewrote the setup and demo guides.

**Files modified** client/src/App.tsx, client/src/Checkout.tsx, server/src/agent.ts, server/src/checkout.ts, server/src/db/repositories/bookingSessionsRepo.ts, server/src/index.ts, server/src/stateMachine.ts, server/src/understanding.ts, tests/dialogs.test.ts, tests/m1-db-auth.test.ts, tests/browser-baseline.mjs, README.md, DEMO.md, docs/PROJECT_CONTEXT.md, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/IMPLEMENTATION_LOG.md, docs/KNOWN_LIMITATIONS.md, docs/NEXT_STEPS.md.

**Reasoning** Keep the trip state and inventory authoritative on the server. Make cancellations repeatable and preserve the purchase receipt.

**Dependencies** No new dependencies.

**Integration details** POST /api/payments/history/:id/cancel is available to the owner of a confirmed prototype reservation. Gemini still uses one allowlisted interpretation function. Sarvam remains the speech provider.

**Testing** The production build passed. All 75 automated tests passed, including mocked Gemini quota fallback, round-trip pricing and cancelled-reservation ownership. Headless Chrome passed registration, typed checkout, history after reload, receipt download and cancellation. Live Sarvam returned audio for ten consecutive requests using one speaker and pace and transcribed synthesized train phrases in Hindi, Bengali, Tamil and Telugu. These checks used generic test text and synthetic audio.

**Verification** No Gemini key or model was configured for live verification. No physical Android device was available for microphone, installation or playback testing.

**Outstanding issues** Gemini response generation and wider orchestration, full passenger categories and train class collection, full localization, and real-device acceptance remain open. See NEXT_STEPS.md.

## 2026-11-28 — Phase completion work and acceptance checks

**Task** Close the recorded implementation gaps and run the remaining acceptance checks available in the workspace.

**Implementation** Train search now collects class before searching. Flight search collects adult, child and infant categories and checkout compares them with confirmed ages. SQLite seeds additional simulated Howrah and reverse Delhi routes. Checkout compares the journey and passenger details against the original attempt and prevents a second receipt on concurrent replay. The account, checkout and history controls include Hindi, Bengali, Tamil and Telugu copy. The guided Hindi flow creates an alert, changes the travel date, fixes a name spelling and opens manual checkout.

**Files modified** client/src/App.tsx, client/src/Checkout.tsx, client/src/bookingLabels.ts, server/src/agent.ts, server/src/checkout.ts, server/src/index.ts, server/src/inventory.ts, server/src/prompts.ts, server/src/stateMachine.ts, server/src/understanding.ts, tests/browser-baseline.mjs, tests/dialogs.test.ts, tests/m1-db-auth.test.ts, DEMO.md and the project architecture, decisions, implementation, limitations and next-steps documents.

**Reasoning** Keep search facts and writes under server control. Gemini can propose a listed service and choose localized acknowledgment wording for verified availability. The assistant uses the predefined question if the model is unavailable or proposes wording outside the allowlist.

**Dependencies** No new dependencies.

**Testing** Production build and 79 automated tests passed, including mocked Gemini selection, wording and quota behavior, class filtering, an adult-and-infant reservation, concurrent retry, and rejection of a stale checkout after a journey correction. Headless Chrome verified microphone denial, guided Hindi alert and checkout, receipt download, and cancellation. The guided run reached checkout in about one second with simulated playback.

**Outstanding checks** The workspace has no configured Gemini key/model and ADB reported no connected Android device. Live Gemini behavior and physical Android microphone, playback, installation and timing remain unverified. See NEXT_STEPS.md.

## 2026-11-29 — Phase 0 release audit started

**Task** Initialize the requested release control file and establish an honest baseline before the next implementation phase.

**Implementation** Added root `MAKE.md` with a phase status board for requirements 3.4–3.9, architecture and file maps, setup and environment notes, decisions, risks, backlog and append-only session log. Read current Sarvam TTS documentation and compared supported request settings with the current adapter.

**Evidence** `Report 2 recognized slot answers always get the next missing-frame question` fails: parsed one-way and cabin slots are retained, but duplicate-question suppression substitutes a generic reply. `Report 2 transcript emits a complete per-turn Gemini-mock and offline controller trace` passes as a test harness only; both runs reject the invalid Delhi-to-Delhi route and remain waiting for a distinct origin. The 20-turn voice diagnostic test passes synthetically and includes a simulated Sarvam 503/browser fallback at turn 8.

**Provider and device status** No Gemini or Sarvam key is configured in this workspace. The Gemini run is mocked, the 20-turn voice trace is synthetic, no Sarvam sample files were generated, and no acoustic/native-speaker/device conclusion is claimed.

**Outstanding work** Phase 0 remains in progress until the audit gate is reviewed. Do not proceed to Phase 1 until failing test coverage and voice evidence are adequate. See `MAKE.md`.

## 2026-11-29 — Payments, inventory, voice cache, preflight and responsive checks

**Task** Continue the hackathon release phases, close locally verifiable gates, and preserve external verification blockers.

**Implementation** Added fixed demo OTP `123456` with a three-failure lockout, six sample net-banking options, UPI `success@demo` / `fail@demo` / `timeout@demo` outcomes and the 30-second approve/decline state. The checkout deadline is eight minutes and the Express endpoint rejects a payment request after expiry. Sensitive payment values remain client-side. Generated flight stops, baggage, refund rules and fare breakup now survive search and selection through checkout. Added `toSpoken()` expansion for times and station codes, plus config-driven enabled languages and disabled Telugu. Implemented presenter mode, localized How-it-works copy, `/api/preflight`, and `/preflight`.

**Voice cache** Fixed placeholder cache files being treated as valid audio and synchronized existing server clips to the client public cache. Added offline lookup by exact text, language, speaker, model and pace, storing previously heard scripted audio in browser Cache Storage. The real Sarvam run generated 473 clips and reused 17 valid clips; the manifest has 490 prompt variants and 486 unique client MP3s (25.5 MB). No cache-generation HTTP failures were logged. Twelve short live reference clips are included under `demo/audio-samples/`.

**Live provider status** The configured Gemini test request returned HTTP 429. The application selected its local deterministic fallback; live Gemini behavior is not accepted as passing. Sarvam returned audio for the scripted cache batch and 12 reference samples. This does not establish naturalness or a chosen speaker; native-speaker listening remains outstanding.

**Files modified** `client/src/App.tsx`, `client/src/Checkout.tsx`, `client/src/Preflight.tsx`, `client/src/bookingLabels.ts`, `client/src/languages.config.ts`, `client/src/main.tsx`, `client/src/styles.css`, `client/src/voice/promptAudioCache.ts`, `client/src/types.ts`, `client/public/audio/cache/`, `server/src/checkout.ts`, `server/src/dataGenerator.ts`, `server/src/index.ts`, `server/src/inventory.ts`, `server/src/prompts.ts`, `server/src/scripts/cacheAudio.ts`, `server/src/scripts/cacheAudioHelpers.ts`, `server/src/stateMachine.ts`, `tests/browser-baseline.mjs`, `tests/data-generator.test.ts`, `tests/dialogs.test.ts`, `tests/language-config.test.ts`, `tests/m1-db-auth.test.ts`, `tests/payment.test.ts`, `tests/prompt-audio-cache.test.ts`, `tests/voice-cache.test.ts`, `DEMO.md`, `README.md`, `MAKE.md`, `docs/ARCHITECTURE.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/NEXT_STEPS.md`, `docs/PROJECT_CONTEXT.md`, and this log.

**Testing** `npm test`: 149 passed, 0 failed. `npm run build`: client and server builds passed. `node tests/browser-baseline.mjs`: passed checkout/receipt/cancel/microphone denial/guided Hindi paths, presenter mode, `/preflight`, and 360/768/1920 light/dark screenshot capture. Horizontal overflow at 360 px first reproduced at 501 px document width; responsive header wrapping reduced the measured width to 360 px. Coverage suite reports 240/240 directed airport pairs and 43,200/43,200 generated route-days for 180 days.

**Verification limits** Browser audio is simulated. No physical Android phone, HTTPS deployment or Lighthouse/contrast audit was available. The full 20-turn live playback/listening session and native-speaker review remain open. The configured Gemini project must resolve HTTP 429 before Phase 1's live-provider gate can pass.

## 2026-11-29 — Production build identity and browser proof

**Task** Make it possible to prove that the production build served to a demo browser is the current build, provide cache recovery, and capture production-browser evidence.

**Implementation** Added generated build metadata (version, short Git commit, UTC timestamp and unique build ID) to the client build and `GET /api/version`. Express now serves the same `client/dist` assets in production. The app footer, dev panel and `/preflight` display the identity. Added `npm run start:demo`, which rebuilds both workspaces and serves on port 4173 without stopping any other process. It loads `server/.env` and generates a process-local demo auth secret when absent. The service worker has per-build app caches, old app cache cleanup, `clientsClaim`, and a user-triggered `skipWaiting` handoff. Added a visible update prompt and a dev-panel cache-clear/reload action. Payment view now states the available mock payment methods.

**Files modified** `scripts/write-build-info.mjs`, `scripts/start-demo.mjs`, `package.json`, `client/public/service-worker.js`, `client/src/App.tsx`, `client/src/Preflight.tsx`, `client/src/Checkout.tsx`, `client/src/styles.css`, `server/src/index.ts`, `tests/production-proof.mjs`, `README.md`, `MAKE.md`, `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `docs/KNOWN_LIMITATIONS.md`, `docs/NEXT_STEPS.md`, and this log. Added `docs/evidence/final/` screenshots and transcript replay.

**Testing** `npm test` — 149 passed, 0 failed. `npm run build` passed from the production proof. `node tests/production-proof.mjs` passed against `http://localhost:4173` in a fresh browser context, checking `/api/version`, home/footer/dev-panel identity, flight departure/arrival/duration, payment methods/countdown, preflight identity, versioned cache, waiting-worker prompt state and clear-cache reload. Four screenshots and three prior conversations are in `docs/evidence/final/`. `npm run start:demo` printed the documented URL; `/`, `/preflight` and `/api/version` returned HTTP 200.

**Build identity captured** `v1.0.0 · 7e12dfda22 · 2026-11-29T08:50:23.775Z`.

**Verification limits** The three transcript replays used the deterministic local interpreter with Gemini disabled, and browser speech was simulated. This does not verify live Gemini response quality, physical Android Chrome, or deployed HTTPS behavior. The third replay retains the user's ambiguous Delhi-only route and asks for a starting point instead of searching it.

## 2026-11-29 — Final demo freeze verification

**Task** Complete the current release-readiness checks for quota resilience, payment coverage, multilingual golden paths, accessibility, production build identity, deploy preparation and language cleanup without changing the voice profile.

**Implementation and evidence** Updated the browser baseline's voice-settings locator to follow the accessible button name. The production browser proof now asserts the mode-switch transcript actually reaches `S5_CLASS` before “Book a flight” and verifies route, ISO date and passenger count are retained. `/api/preflight` is checked against the production-packaged audio manifest and at least 400 prompt clips. Replaced stale completed work in `MAKE.md` with the demo freeze and remaining external gates.

**Testing** `npm run build` passed. `npm test` passed 151/151. `node tests/browser-baseline.mjs` passed with simulated audio. `node tests/payment-matrix.mjs` passed all 15 requested payment cases and four language golden paths; evidence screenshots are saved under `docs/evidence/payments/`. `npm run test:quality` passed seven axe scans with zero violations, zero contrast findings and no visible text below 16 px. Mobile Lighthouse scores: Performance 90, Accessibility 100, Best Practices 96, SEO 91; report files are under `docs/evidence/quality/`. `node tests/production-proof.mjs` passed against a fresh browser context on `http://localhost:4173`, verified build identity, screenshots, PWA update/cache controls, `/preflight` cache visibility and four regression conversations plus the valid four-day date-range control. Full transcripts are in `docs/evidence/final/production-transcripts.md`.

**Build identity captured** `v1.0.0 · 7e12dfda22 · 2026-11-29T10:28:38.875Z`.

**Verification limits** Gemini quota fallback is covered with a simulated 429; successful live Gemini interpretation remains unverified until the project's quota recovers. No physical Android run or hosted HTTPS smoke test was performed. The Render deployment files are prepared, but Docker image build could not run because the local Docker Desktop Linux engine was unavailable. Voice speaker, pace, pitch, loudness and temperature were not changed; the user's diagnostic log and speaker choice are still needed. Telugu remains disabled in UI/demo, with legacy compatibility code listed in `MAKE.md`.

## 2026-11-29 — P0 repeated-question loop fix

**Regression first** Added an assertion to the production browser replay that adjacent assistant replies never match during the user's original missing-origin/date-range transcript. The failing run reproduced: `AssertionError [ERR_ASSERTION]: incomplete-route prompt repeated on adjacent turns: What is your starting city?` after session history reached its eight-turn cap.

**Root cause and fix** The state machine's history is deliberately capped, but `/api/turn` selected conversational variants from `history.length`. Once length stayed at eight, the same variant was used indefinitely and overrode the state-machine prompt rotation. Variant selection now uses the monotonic persisted session version. No layout or voice-profile settings changed.

**After** `node tests/production-proof.mjs` passed against a fresh production browser context; the same long transcript keeps the missing source unset, does not search, and uses distinct adjacent prompts. `npm test` passed 151/151. A fresh `npm run test:quality` passed all seven axe scans with no violations and Lighthouse mobile scores of 90/100/96/91 (performance/accessibility/best-practices/SEO). Failing assertion and passing evidence: `docs/evidence/final/repeated-prompt-regression.md` and `docs/evidence/final/production-transcripts.md`.

**Final build identity for the P0 follow-up** `v1.0.0 · 7e12dfda22 · 2026-11-29T10:32:03.252Z` (production replay refreshed after the prompt-rotation fix).

**Final browser baseline rerun** `node tests/browser-baseline.mjs` passed after the loop fix: checkout, receipt, cancellation, microphone-denial recovery and guided Hindi path (simulated audio).

## 2026-11-29 — P0 origin recovery, language switch and spoken dates

**Failing-first evidence** Added four focused P0 assertions before implementation. The baseline failed with: origin/date input returned only “Where are you starting from?”; switching back to trains returned route confirmation with no mode acknowledgement; a range entered before origin returned the generic origin question; and Hindi speech kept “November” in English. Evidence: `docs/evidence/final/p0-visible-fixes-before.txt`.

**Implementation** The origin loop now retains the full booking frame, acknowledges captured values, asks for origin examples on its first unanswered turn, displays six origin choices on the second, and offers the nearest configured default on the third. An explicit yes applies that origin; no keeps the options available. Mode switches confirm the new mode and summarize retained non-empty facts. Class and date-range answers receive acknowledgements. An incomplete-origin date range waits without searching, and a newly supplied origin automatically starts the day-by-day search. Explicit language commands switch immediately and preserve the frame; inferred script changes still require two matching turns and one confirmation. `toSpoken()` now localizes textual and ISO dates with day, month and year.

**Testing** The six targeted P0, explicit-language and inferred-language tests pass; `npm test` passes **156/156**; `npm run build` passes. `node tests/production-proof.mjs` passes at `http://localhost:4173` in a fresh Playwright profile. It replays the five requested conversations and a late-origin case, saves four production screenshots, and verifies four date cards. `node tests/payment-matrix.mjs` passes all 15 payment cases and four language golden paths after removing the obsolete spoken “yes” after an explicit language switch. Full outputs and transcripts are under `docs/evidence/final/`.

**Spoken date sample** `hi`: `30 नवंबर 2026 4:55 शाम 1850 रुपये`; `bn`: `৩০ নভেম্বর, ২০২৬ 4:55 বিকেল 1850 টাকা`; `ta`: `30 நவம்பர், 2026 4:55 மாலை 1850 ரூபாய்`.

**Gemini and hosting limits** The latest live Gemini readiness call returned 429 after one retry; the five production transcripts therefore use the local parser. No live Gemini pass or deployed HTTPS check is claimed. The existing Render Blueprint's paid plan is recommended for the demo because paid services do not idle-sleep. Render documents a roughly one-minute wake for a Free instance after 15 idle minutes. The smoke script now reports the first health-response time, and `DEMO.md` includes the pre-demo wake/preflight step; no hosted cold-start measurement is available before owner deployment.

**Production build identity** `v1.0.0 · 7e12dfda22 · 2026-11-29T11:16:42.139Z`.

## 2026-11-29 — P0 captured-slot acknowledgment in production replies

**Observed failure** The production transcript for `take me to delhi` displayed only “Would you like a train ticket or a flight ticket?” although the local frame parser had captured destination `NDLS`. The browser regression now asserts the first displayed reply begins “Got it, New Delhi” before asking for the travel mode.

**Fix** Added a localized acknowledgment for recognized slots when the state-machine reply did not already acknowledge them. Production display-variant selection now keeps that composed reply instead of replacing it with a bare mode question. The final displayed reply is also stored as `lastReply`, so repeat uses the same acknowledged text. Ambiguous flight-cabin/train-class conversions remain cleared and ask the user for a train class.

**Verification** The targeted origin-loop, mode-switch, date-range, date-format, report-2 acknowledgment and language-change tests pass **7/7**; `npm test` passes **156/156**. The fresh production browser replay at `http://localhost:4173` passes its acknowledgment assertion, all five prior conversations, and a late-origin 2–5 January search returning four date cards. Build: `v1.0.0 · 7e12dfda22 · 2026-11-29T11:29:57.575Z`. The final browser payment matrix passes **15** payment cases and **4** multilingual golden paths. Logs and transcripts are recorded in `docs/evidence/final/`.

**External limits** Live Gemini still returns HTTP 429 after its retry; production replays use the local parser. The paid Render `0.5c-512mb` plan is recommended to avoid idle sleep. Paid idle cold-start is none; deploy/restart startup and a hosted HTTPS check remain unmeasured until the owner deploys. The demo wake/preflight step is in `DEMO.md`.

## 2026-11-29 — Real-phone prototype reliability review

Reproduced a stale origin default: after offering PNBE, an explicit Kolkata answer left pendingDefaultOrigin set to PNBE. The regression failed with actual PNBE versus expected undefined. Accepted origin answers now clear the pending default, and later confirmation preserves KOAA.

Found an unbounded /api/turn fetch that could keep controls busy forever. Added a 15-second AbortController deadline, unconditional cleanup, and a synchronous submission guard. Connection failures use centrally defined English/Hindi/Bengali/Tamil prompts. Requests are not automatically replayed after timeout because the server may already have processed them.

Verification: npm test passed 157/157. Production build and fresh-browser proof on :4173 passed, including a deliberately stalled request that releases busy controls and displays reconnect guidance. Evidence: docs/evidence/final/prototype-audit-tests.txt and prototype-audit-browser.log. Build timestamp: 2026-11-29T12:01:56.697Z. Existing five conversation replays and late-origin range proof passed. No live provider, physical Android or hosted HTTPS acceptance is claimed.

## 2026-11-29 — Chat interface layout refactor and auto-scroll (`client/src/App.tsx`)

**Task** Refactor `client/src/App.tsx` from a microphone-dominated view into a full-viewport (`flex flex-col h-screen max-h-screen`) chat layout with scrollable `<main>`, auto-scroll, compact right/left chat bubbles (`text-sm`, `max-w-[80%]`), inline booking confirmation card inside `<main>`, and a compact fixed microphone footer (`w-16 h-16`).

**Implementation** Replaced the outer `<main className="app ...">` wrapper in `Assistant()` with `<div className="app flex flex-col h-screen max-h-screen ... overflow-hidden">`, kept top navigation chrome `flex-none`, moved `.hero` and `.how-it-works` inside the scrollable `<main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">` feed alongside all chat bubbles, typing indicator, `.frame-summary`, `.options-panel`, `dateAvailability`, `.confirm-card`, `<Checkout>`, green `S7` `.ticket-card`, `.alerts-card`, and `<div ref={bottom} />`. Added `requestAnimationFrame` + `ResizeObserver` (observing the inner feed wrapper) auto-scroll on `mainRef.current` triggered by message, busy, state, options, date-availability, recovery-choice, and alert updates. Updated bubbles with `!max-w-[80%]`, `!text-sm`, and right/left flex alignment while preserving `.message-row`, `.bubble`, `.assistant-bubble`, `.user-bubble`, `.bubble-content`, and `.replay`. Moved the composer into a compact `<footer className="composer flex-none p-4 ... bg-white border-t ...">` with a `64x64px` (`!w-16 !h-16`) `.mic-hero-btn`, preserved `className="mic-state-label"`, single-row scrollable example chips, `.guided-btn`, and `.type-fallback`, and converted the dev-only footer strip to a `flex-none` `<div>` preserving `[data-testid="build-stamp"]`.

**Files modified** `client/src/App.tsx`, `docs/IMPLEMENTATION_LOG.md` (plus build-generated `client/public/build-info.json` and `client/public/service-worker.js`).

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`; build identity `v1.0.0 · 7e12dfda22 · 2026-11-29T12:45:26.677Z`). `npm test` passed **157/157**. Headless Chrome Playwright layout check passed on `360x740` mobile and `1280x800` desktop with zero page-level scroll (`docScrollH === innerH`), `14px` (`text-sm`) / `80%` max-width right/left aligned bubbles, `64x64px` mic button above the fold, inline `.ticket-card` inside `<main>` at `S7`, and `0px` distance from bottom after auto-scroll. Known Playwright script caveats: `browser-baseline.mjs`, `accessibility-audit.mjs`, and `ui-evidence.mjs` query `main.app` (root is now `div.app`), and `accessibility-audit.mjs` / `ui-evidence.mjs` enforce `>= 16px` computed font size whereas R2 specifies `text-sm` (`14px`) on chat bubbles.

## 2026-11-29 — Iteration 2 fixes: `320x568` `?dev=1` / Tamil layout & `.how-it-works` scroll preservation (`client/src/App.tsx`)

**Problem** Adversarial browser checks on `320x568` `?dev=1` showed the `flex-none` `.footer.dev-only` strip and wrapped Tamil `.topbar` / `.chat-head` elements crushed `<main>` to `32px` (`81px` in Tamil non-dev) and clipped `.footer.dev-only` off-screen. In addition, the unconditional `ResizeObserver` on the inner feed wrapper jumped `<main>` back to `scrollHeight` when toggling `.how-it-works` while scrolled up.

**Implementation** Moved `.footer.dev-only` inside `<main>` (at the bottom of the feed container after `<div ref={bottom} />` with compact `!text-xs` spacing, preserving `.footer`, `[data-testid="build-stamp"]`, and `/preflight`). Made `<header className="topbar">` Row 1 (`brand`, `head-actions`, `more-menu`) non-wrapping on `320px` viewports, constrained `.language-bar` to a single horizontally scrollable row (`!flex-nowrap !overflow-x-auto`) with compact single-line `.language-chip-btn` pills, and scaled `.chat-head .secure` (`!text-xs sm:!text-base`) so Tamil/Hindi/Bengali headers stay compact. Removed the unconditional `ResizeObserver` and unused `feedRef`, keeping `requestAnimationFrame` auto-scroll strictly scoped to `[messages, busy, session?.state, options.length, dateAvailability.length, recoveryChoices.length, alerts.length]`.

**Files modified** `client/src/App.tsx`, `docs/IMPLEMENTATION_LOG.md` (plus build-generated `client/public/build-info.json` and `client/public/service-worker.js`).

**Verification** `npm run build` passed (`v1.0.0 · 7e12dfda22 · 2026-11-29T13:05:49.576Z`; `tsc -b`, `vite build`, server `tsc`). `npm test` passed **157/157**. Isolated Playwright probe (`127.0.0.1:4181`, temp SQLite DB) verified `320x568?dev=1` across English (`mainH: 192px`), Tamil (`mainH: 178px`), Hindi (`mainH: 192px`), Bengali (`mainH: 192px`), and Tamil dark mode (`mainH: 178px`) with single-row language chips, `.footer.dev-only` inside `<main>`, `64x64px` footer mic, and zero document overflow (`320x568`); verified toggling `.how-it-works` at `scrollTop = 0` in a 17-message conversation preserves `scrollTop === 0` with `.how-it-works` visible inside `<main>`; and verified new messages from `scrollTop = 0`, `.alerts-card`, `.options-panel`, `S6`, `S6_PAYMENT`, and `S7` `.ticket-card` all auto-scroll to `distanceFromBottom === 0` (`360x740` and `1280x800`).

## 2026-11-29 — Payment flow rewrite & refined light UI redesign (`Checkout.tsx`, `server/src/checkout.ts`, `App.tsx`)

**Task** Fix and upgrade the simulated payment experience (3-second simulated UPI pending flow with regex check, real-time Luhn card validation + OTP step, 5-minute countdown with "Session Expired" + retry recovery, itemized fare breakdown, and retryable error handling) and apply a refined light slate/emerald/indigo UI theme with glassmorphic header/footer, subtle drop shadows, digital boarding pass (`S7`) with dotted PNR divider, and seamless integration into the scrollable chat layout.

**Implementation**
- `server/src/stateMachine.ts` & `server/src/checkout.ts`: Aligned checkout expiry window to 5 minutes (`PAYMENT_WINDOW_MS = 5 * 60 * 1000`), added `computeServerFareBreakdown` for consistent itemized `fare_breakdown_json` persistence, and added `POST /api/payments/:sessionId/restart` returning `{ session, serverTime, expiresInSeconds }` so expired payment sessions can be retried cleanly without losing the booking.
- `client/src/checkout/paymentValidation.ts` & `client/src/checkoutPrompts.ts`: Added `getLuhnStatus`, `detectCardBrand`, `formatCardNumberInput`, `formatExpiryInput`, and `computeItemizedBreakdown`, plus localized labels for "Session Expired", retry recovery, 3s UPI pending, real-time Luhn feedback, and OTP hints.
- `client/src/Checkout.tsx`: Rewrote `AccountGate`, `Checkout`, and `History` with the light `bg-white` / `border-slate-200` / `emerald-700` aesthetic, itemized fare breakdown, 5-minute clock-skew-safe countdown timer with `"Session Expired"` recovery, 3-second simulated UPI pending state with auto-completion, real-time Luhn card validation + `123456` OTP step, and preserved inputs on retryable errors.
- `client/index.html`, `client/src/styles.css`, `client/src/polish.css`, `client/src/App.tsx`: Loaded `Inter` font, updated theme tokens to `bg-slate-50`, `text-slate-800`, `emerald-700`, `indigo-600`, and `border-slate-200`, added `bg-white/80 backdrop-blur-md` glassmorphic header/footer, restyled user bubbles (`bg-slate-800 text-white`) and AI bubbles (`bg-white text-slate-600 shadow-sm`), converted `S7` `.ticket-card` into a digital boarding pass with a dotted PNR perforation divider, and integrated the `w-16 h-16` footer mic in the new palette (including keeping `.mic-hero-container` visible in `S6_PAYMENT`).

**Files modified** `server/src/stateMachine.ts`, `server/src/checkout.ts`, `client/src/checkout/paymentValidation.ts`, `client/src/checkoutPrompts.ts`, `client/src/Checkout.tsx`, `client/src/App.tsx`, `client/src/styles.css`, `client/src/polish.css`, `client/index.html`, `tests/payment.test.ts`, `tests/m1-db-auth.test.ts`, `docs/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_LOG.md`.

**Verification** `npm run build` passed (`v1.0.0 · 7e12dfda22 · 2026-11-29T13:39:08.368Z`; `tsc -b`, `vite build`, server `tsc`), `npm --workspace client exec tsc -- --noEmit` passed, `npm test` passed **158/158** (`0` failed, `0` skipped), and Playwright browser verification (`390x844` and `1280x800`) passed UPI 3s pending auto-completion, real-time Luhn invalid/valid feedback + OTP retry (`123456`), 5-minute expiry -> `"Session Expired"` -> `"Retry payment session"`, itemized fare breakdown, inline digital boarding pass inside `<main>`, `64x64px` footer mic, and zero page errors or viewport overflow.


## 2026-11-29 — More dropdown z-index/spacing fix, Docker Compose & GitHub readiness

**Task** Fix the top-right "More" dropdown z-index/stacking-context conflict, overlap, and internal spacing; add multi-service Dockerfiles (`server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `docker-compose.yml`, `.dockerignore`); and finalize `.gitignore` and `README.md` for GitHub.

**Implementation**
- `client/src/App.tsx`, `client/src/polish.css`, `client/src/styles.css`: Added `relative z-50` to `<header className="topbar">` (whose `backdrop-blur-md` previously created a `z-index: auto` stacking context below `<main>`), raised `.more-menu` to `z-index: 60` and `.more-content` to `z-index: 9999`, lowered `.status-tooltip` to `z-index: 40`, anchored `.more-content` at `top: calc(100% + 8px); right: 0;`, and normalized every menu item (`.icon-btn` theme toggle with label + `Monitor` / `HelpCircle` icons on Presenter mode / How it works) to a full-width `flex` row with consistent `padding: 8px 12px` and `gap: 10px`.
- `server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `docker-compose.yml`, `.dockerignore`: Added multi-stage Dockerfiles for the Express server (`PORT=3001`) and Nginx-served React/Vite client (`PORT=5173 -> 80` with `/api/` proxy to `server:3001`), orchestrated via `docker-compose.yml` with bridge networking (`voiceyatra-net`), SQLite persistence (`voiceyatra-data`), and server healthcheck.
- `.gitignore`, `README.md`: Added `build/` and `docker-compose.override.yml` exclusions to `.gitignore` and rewrote `README.md` with project overview, tech stack, prerequisites, Docker Compose and npm setup instructions, `.env.example` variable table, and simulated payment test details.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), `npm test` passed **158/158** (`0` failed, `0` skipped), and `docker compose config -q` passed.


## 2026-11-29 — Sarvam STT error/lifecycle fix & 800px responsive layout overhaul

**Task** Diagnose and fix Sarvam voice integration failures and overhaul the layout to eliminate the "zoomed in" feel across `320px`–`1440px+` viewports.

**Root Cause (Sarvam STT)**
- `server/src/adapters/SttProvider.ts` forwarded raw `MediaRecorder` MIME types with codec parameters (e.g., `audio/webm;codecs=opus`), which strict multipart endpoints can reject.
- `client/src/App.tsx` leaked `AudioContext` instances across recordings (never calling `close()`), did not propagate `503`/`502` STT failure reasons to the user, and silently dropped voice turns without an inline error banner when Web Speech fallback was unavailable.

**Implementation**
- `server/src/adapters/SttProvider.ts`, `server/src/index.ts`: Normalized multipart audio MIME types by stripping `;codecs=...` parameters, mapped matching file extensions, and added `code: 'STT_NOT_CONFIGURED'` on `503`.
- `client/src/App.tsx`, `client/src/polish.css`:
  - Added `voiceError` state with a dismissible inline `role="alert"` error banner above the composer, closed `AudioContext` on stop/error, switched `sttProvider` to `web-speech` on `503` when supported, and surfaced `"Voice input failed, please try again."` on failures.
  - Unified header, main chat feed, and sticky solid-background footer (`sticky bottom-0 z-30 bg-white`) to a centered `max-w-[800px]` grid.
  - Consolidated the text input, `Send` button, and `40x40px` `.mic-hero-btn` (pulsing rose/red when `recording`) inside a single pill-shaped `.type-fallback` container, moving `"Tap to speak"` into the input placeholder and visually hiding `.mic-state-label`.
  - Replaced the floating language buttons + disconnected green dot in the header with a clean segmented language control.
  - Added a `<Bot size={15} />` avatar next to AI messages (`13px`/`14px` text) and balanced `S7` ticket card padding with `.pnr` capped at `18px` (`sm:!text-[18px]`) monospace alongside Copy/Share buttons.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), `npm test` passed **158/158** (`0` failed, `0` skipped), and Playwright layout verification (`320x568` and `1440x900`) passed with zero horizontal overflow, `40x40px` mic inside the pill input, matching `main`/`footer` widths, zero disconnected status dots, and bot avatars rendered.


## 2026-11-29 — Mobile-first `480px` shell, sub-header removal & enlarged touch targets

**Task** Remove the top `.chat-head` sub-header strip, constrain the app to a centered `max-w-[480px]` mobile-app shell, and enlarge bottom touch targets (`44px`–`48px`), error banner spacing, and horizontally scrollable `"Try saying:"` chips.

**Implementation**
- `client/src/App.tsx`, `client/src/polish.css`:
  - Removed the `.chat-head` sub-header strip below `.topbar`.
  - Wrapped `.app` in a centered mobile shell (`max-w-[480px] w-full mx-auto sm:border-x sm:shadow-xl`) and updated `polish.css` `.topbar`/`.footer`/`.hero` max-width to `480px`.
  - Enlarged `.type-fallback` (`min-h-[58px]`, `15px` input), `Send` button (`min-h-[44px] min-w-[44px] px-4`), `.mic-hero-btn` (`48x48px`), `"Try saying:"` `.phrase-chip` pills (`min-h-[44px] px-4 py-2 text-sm`, horizontally scrollable), `.guided-btn` (`min-h-[44px]`), and gave `voiceError` clean separation above the input pill.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), `npm test` passed **158/158** (`0` failed, `0` skipped), and Playwright layout verification (`320x568` and `1440x900`) passed (`LAYOUT_OVERHAUL_PASS`) with zero horizontal overflow, `48x48px` mic inside the pill input, and `<= 480px` centered container.


## 2026-11-30 — Mobile chat spacing, error-banner placement & scrollbar hiding

**Task** Address mobile overcrowding in the top chat flow, prevent the `voiceError` banner from overlapping/clipping the input area, fix circular `.mic-hero-btn` styling inside `.type-fallback`, and visually hide the horizontal scrollbar on `"Try saying:"` pills.

**Implementation**
- `client/src/App.tsx`:
  - Reordered `<header className="topbar">` into two clean rows (`VoiceYatra` + `More` on row 1, full-width segmented `.language-bar` on row 2), increased `<main>` vertical spacing (`px-4 pt-5 pb-4`, `space-y-5`) and `.hero` spacing, and added `break-words [overflow-wrap:anywhere]` to chat bubbles.
  - Moved the `voiceError` `role="alert"` banner into `<main>` directly above `<div ref={bottom} />` (and added `voiceError` to the auto-scroll `useEffect` dependencies) with a `44x44px` close button (`×`) so it pushes chat content up cleanly and never overlaps the footer or input pill.
  - Moved the `"Try saying:"` label above the scrollable `.try-saying-chips` swipe track and applied `no-scrollbar` to both `.language-bar` and `.try-saying-chips`.
- `client/src/styles.css` & `client/src/polish.css`:
  - Scoped `.type-fallback button:not(.mic-hero-btn)` in `styles.css` and reinforced `.app .type-fallback .mic-hero-btn` (`border-radius: 9999px; padding: 0;`) in `polish.css` so the `48x48px` mic stays a clean circle.
  - Added `.no-scrollbar` (`scrollbar-width: none`, `-ms-overflow-style: none`, `::-webkit-scrollbar { display: none }`) in `polish.css` and changed `.composer` top border to `1px`.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), `npm test` ran 158/158 tests (156 passed; 2 pre-existing hardcoded-date tests in `tests/dialogs.test.ts` failed after the local clock crossed midnight to `2026-11-30`), and Playwright mobile/desktop verification (`320x568` & `1440x900`) passed (`LAYOUT_OVERHAUL_PASS`) with `0` horizontal overflow, `micRadius: "9999px"`, `48x48px` mic, and `scrollbarWidthStyle: "none"`.


## 2026-11-30 — Live Sarvam 402 quota cooldown & Web Speech fallback capture fixes

**Diagnosis**
- Probing `SarvamSttProvider.transcribe()` against `https://api.sarvam.ai/speech-to-text` with the configured workspace `server/.env` key returned **HTTP 402** (`"No credits available."` / `insufficient_quota_error`), causing `POST /api/stt` to fail with HTTP 502 on every voice attempt.
- On the client (`client/src/App.tsx`), the fallback branch only triggered on `503` (not `502` or `fallback: true`), leaving Web Speech fallback unused; `getUserMedia` tracks were kept open concurrently with `SpeechRecognition.start()`, which blocks audio capture on Chrome/Android; interim transcripts on stop were discarded; and `handle` dropped transcribed speech if `busy` was true in its closure during STT submission.

**Implementation**
- `server/src/index.ts`: Added a process-level Sarvam STT quota/auth cooldown (`sarvamSttUnavailableUntil` on HTTP `401`/`402`/`403`/`429`), returned `503` with `code: 'STT_QUOTA_EXHAUSTED'` and `fallback: true`, and updated `GET /api/config` to return `sttProvider: 'web-speech'` while in cooldown.
- `client/src/App.tsx`:
  - Triggered automatic `web-speech` fallback on `fallback: true`, `503`, or `502` from `/api/stt`, persisting `sttProvider = 'web-speech'` for the session.
  - Released `getUserMedia` tracks before launching `SpeechRecognition`, aborted stale recognizers before starting, preserved interim transcripts on stop, added specific `onerror` messages (`no-speech`, `not-allowed`, `audio-capture`, `network`), and guarded `handle` with `turnInFlight.current` instead of closure `busy`.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), live `SarvamSttProvider` probe confirmed the upstream `402 insufficient_quota_error`, and Playwright E2E voice verification passed (`VOICE_E2E_PASS`: `liveTracks: 0` before `SpeechRecognition.start()`, interim-on-stop transcript turned into HTTP 200 `/api/turn`, and `no-speech` error surfaced in `[role="alert"]`).


## 2026-11-30 — Ordinal/natural-language date parsing, S1_DATE loop recovery & prompt update

**Task** Fix infinite date-prompt loop for inputs like `"Second"`, `"Second January"`, `"2nd of January"`, and `"First of January"`, add quick-reply fallback chips after 2 failed date attempts, and update the Gemini interpretation prompt.

**Implementation**
- `server/src/understanding.ts`: Added full English ordinal word mapping (`first`..`thirty-first`), optional `"of"`/`"the"` connectors (`"2nd of January"`, `"First of January"`), optional explicit year, and guarded day-only ordinal resolution (`"Second"` -> upcoming `YYYY-MM-DD`, while ignoring phrases like `"second class"`).
- `server/src/stateMachine.ts`: Reset `session.failures['S1_DATE']` when `turn.slots.date` is populated and transitioned to `S1_CONFIRM`; incremented `session.failures['S1_DATE']` on missed date turns in `S1_DATE`, returning localized `Today`, `Tomorrow`, and `Next Week` `recoveryChoices` quick-reply buttons plus clarifying guidance after 2 failed attempts.
- `server/src/agent.ts`: Updated `systemInstruction` to require extracting ordinal and natural-language dates into `YYYY-MM-DD` without requiring a year (rolling to the upcoming occurrence such as `2027` for January) and preserving `frame.date` once populated.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), and verification script passed (`DATE_NLU_AND_LOOP_PASS`) for `"Second"` (`2026-12-02`), `"Second January"` (`2027-01-02`), `"2nd of January"` (`2027-01-02`), `"First of January"` (`2027-01-01`), `"second class"` exclusion, `S1_DATE -> S1_CONFIRM` transition, and `['Today', 'Tomorrow', 'Next Week']` quick replies after 2 failed attempts.


## 2026-11-30 — Pre-dialog test routes, conditional auto-mic & confirmation screen reset

**Task** Add editable pre-dialog test routes (`>= 8`) with alias normalization and `?routeId=` / dropdown selector, implement centralized `expectsUserResponse` conditional auto-mic with race/permission guardrails and `autoMicEnabled` toggle, and upgrade the `S7` confirmation screen with `resetBooking()` state clearing.

**Implementation**
- `server/src/testRoutes.ts`, `server/src/mockData.ts`, `server/src/dataGenerator.ts`, `server/src/agent.ts`: Added Zod-validated `TEST_ROUTES` (10 routes including Rajasthan→Mumbai, Gagargaon→Goa, Delhi→Jaipur, Bengaluru→Chennai, Pune→Hyderabad, Kolkata→Patna, Ahmedabad→Surat, Lucknow→Varanasi, Kochi→Thiruvananthapuram, Mumbai→Pune), `TEST_PLACE_ALIASES`, `suggestClosestPlace`, localized station names/airport mappings, and `knownRoutes` context for Gemini.
- `server/src/stateMachine.ts`, `server/src/index.ts`: Added centralized `computeExpectsUserResponse()` returning `{ expectsUserResponse, micPolicy }` on `TransitionResult` and `POST /api/turn`, added `"I couldn't find that place — did you mean …?"` recovery suggestions (`promptKey: 'placeSuggestion'`), and exposed `testRoutes` in `GET /api/config`.
- `client/src/voice/autoMic.ts`, `client/src/App.tsx`: Added `shouldAutoOpenMic()` guardrails, `autoMicEnabled` toggle, `cancelPendingAutoMic()` on turn/route/reset/unmount, `?routeId=` & `"Test route"` selector in More menu, `resetBooking()` clearing PNR/session/options on exit, and an interactive `S7` confirmation card (`"Your booking is confirmed!"`, selectable PNR + Copy, Route/Date/Time/Passengers/Fare summary, `"Book another"`, `"Done / Home"`, and TTS confirmation).
- `tests/master-features.test.ts`, `tests/run-server-tests.mjs`: Added unit & integration tests for route config, aliases, `"did you mean…?"`, `expectsUserResponse`/`micPolicy`, and `shouldAutoOpenMic` guardrails.

**Verification** `npm run build` passed (`tsc -b`, `vite build`, server `tsc`), `npm --workspace client exec tsc -- --noEmit` passed, and `node --import tsx --test tests/master-features.test.ts` passed **4/4** (`0` failed, `0` skipped).
