import {searchInventory, explainInventoryMiss, buildDateAvailability} from './inventory.js';
import { flightAirports, flightCoverageReport } from './dataGenerator.js';
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { explainVerifiedSearch, geminiSessionStatus, phraseControllerReply, planTurn } from './agent.js';
import { checkout } from './checkout.js';
import { newSession, recoverFromEmptySearch, transition, type Session, type Turn } from './stateMachine.js';
import { SarvamSttProvider, type SttProvider } from './adapters/SttProvider.js';
import { TEST_ROUTES } from './testRoutes.js';
import { computeExpectsUserResponse } from './stateMachine.js';
import { SarvamTtsProvider, BrowserTtsProvider, SARVAM_VOICES, sarvamLanguageCode, type TtsProvider } from './adapters/TtsProvider.js';
import { LocalNotifyAdapter } from './adapters/NotifyAdapter.js';
import { vocabulary, trains, flights, stations, stationName } from './mockData.js';
import { say, saySpoken, hasConversationalVariant, formatForSpeech, locale, type Language } from './prompts.js';
import {
  initDatabase,
  getBookingSessionById,
  upsertBookingSession,
  deleteBookingSession,
  getVoiceSettings,
  upsertVoiceSettings,
  createAlert
} from './db/index.js';
import { getAuthSecret, optionalAuth, requireAuth } from './auth/index.js';
import { authRouter } from './routes/auth.js';
import { redactValue, safeLog } from './utils/redact.js';
import {
  ValidationError,
  VALID_LANGUAGES,
  requireNonEmptyString,
  requireLanguage,
  parseBoundedNumber,
  requireSafeId
} from './utils/validate.js';

export const app = express();
app.disable('x-powered-by');

type RecoveryChoice = { label: string; utterance: string };
const dateLabel = (iso: string, language: Language) => new Intl.DateTimeFormat(language === 'en' ? 'en-IN' : language, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${iso}T12:00:00+05:30`));
function recoveryChoicesFor(trip: Session['trip']): RecoveryChoice[] {
  const choices: RecoveryChoice[] = [];
  const addDays = (iso: string, offset: number) => {
    const value = new Date(`${iso}T12:00:00.000Z`);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  };
  if (trip.date) {
    for (const offset of [-2, -1, 1, 2, 3]) {
      const date = addDays(trip.date, offset);
      const options = searchInventory({ ...trip, date });
      if (!options.length) continue;
      const dateText = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(`${date}T12:00:00+05:30`));
      choices.push({ label: `${dateText}: ${options[0].name}, ₹${options[0].fare}`, utterance: dateText });
      if (choices.length >= 3) break;
    }
  }
  const otherMode = trip.kind === 'train' ? 'flight' : 'train';
  const modeOptions = searchInventory({ ...trip, kind: otherMode, class: undefined });
  if (modeOptions.length) choices.push({ label: `Try ${otherMode}s: ${modeOptions[0].name}`, utterance: `book a ${otherMode}` });
  for (const candidate of stations) {
    if (candidate.code === trip.source || candidate.code === trip.destination) continue;
    for (const proposed of [{ ...trip, source: candidate.code }, { ...trip, destination: candidate.code }]) {
      const options = searchInventory(proposed);
      if (!options.length) continue;
      const label = `${candidate.name} route: ${options[0].name}`;
      const utterance = `from ${stationName(proposed.source || '')} to ${stationName(proposed.destination || '')}`;
      if (!choices.some(choice => choice.utterance === utterance)) choices.push({ label, utterance });
      if (choices.length >= 6) return choices;
    }
  }
  if (!choices.length && trip.kind === 'train') choices.push({ label: 'Set an alert for booking', utterance: 'set an alert' });
  return choices;
}

function factsForControllerReply(result: ReturnType<typeof transition>): string[] {
  const trip = result.session.trip;
  const lower = result.reply.toLocaleLowerCase();
  const candidates = [
    trip.source ? stationName(trip.source) : '',
    trip.destination ? stationName(trip.destination) : '',
    trip.date ?? '',
    trip.passengerCount ? String(trip.passengerCount) : '',
    trip.kind
  ];
  return [...new Set(candidates.filter(value => value && lower.includes(value.toLocaleLowerCase())))];
}

const geminiPhrasedAct = (result: ReturnType<typeof transition>) =>
  ['clarify', 'route-conflict', 'unavailable', 'intent-required', 'none'].includes(result.action) ||
  ['noMatch', 'emptySearch', 'routeSameOrigin', 'routeSameDestination'].includes(result.promptKey ?? '');

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), microphone=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/payments')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

// Restricted CORS allowlist with credentials support for HTTP-only cookies
const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3001',
  'http://127.0.0.1:3001'
];

function getAllowedOrigins(): Set<string> {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return new Set(configured.length > 0 ? configured : DEFAULT_DEV_ORIGINS);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || getAllowedOrigins().has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json({ limit: '2mb' }));

// 25MB in-memory upload limit; discarded immediately after transcription
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

const notifyAdapter = new LocalNotifyAdapter();

// Initialize Speech Providers based on environment (Sarvam AI only)
const sttProvider: SttProvider = process.env.SARVAM_API_KEY
  ? new SarvamSttProvider()
  : new SarvamSttProvider('dummy-keyless');

const ttsProvider: TtsProvider = process.env.SARVAM_API_KEY
  ? new SarvamTtsProvider()
  : new BrowserTtsProvider();

let sarvamSttUnavailableUntil = 0;
let sarvamSttUnavailableReason = '';

function isSarvamSttInCooldown(): boolean {
  return Date.now() < sarvamSttUnavailableUntil;
}

function validateOptionalSpeaker(val: unknown): string | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val !== 'string') {
    throw new ValidationError('speaker must be a string');
  }
  const normalized = val.trim().toLowerCase();
  if (!SARVAM_VOICES.some(v => v.id === normalized)) {
    throw new ValidationError(`Unsupported speaker: ${normalized}`);
  }
  return normalized;
}

// Auth routes
app.use('/api/auth', authRouter);
app.use('/api/payments',checkout);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

function readBuildInfo() {
  const candidates = [
    path.resolve(process.cwd(), 'client/dist/build-info.json'),
    path.resolve(process.cwd(), 'client/public/build-info.json')
  ];
  for (const candidate of candidates) {
    try {
      return JSON.parse(fs.readFileSync(candidate, 'utf8')) as {
        version: string; commit: string; builtAt: string; buildId?: string; mode?: string
      };
    } catch {}
  }
  let version = 'unknown';
  try { version = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')).version; } catch {}
  return { version, commit: process.env.BUILD_COMMIT || 'working-tree', builtAt: 'development source', buildId: 'development', mode: 'development' };
}

app.get('/api/version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const info = readBuildInfo();
  res.json({ ...info, mode: process.env.NODE_ENV === 'production' ? 'production' : 'development' });
});

app.get('/api/preflight', (_req, res) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const cacheCandidates = [
    path.resolve('client/dist/audio/cache'),
    path.resolve('client/public/audio/cache'),
    path.resolve('audio-cache')
  ];
  const cacheDir = cacheCandidates.find(candidate => fs.existsSync(path.join(candidate, 'manifest.json')))
    ?? cacheCandidates.find(candidate => fs.existsSync(candidate))
    ?? cacheCandidates[0];
  const clipCount = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter(name => name.endsWith('.mp3')).length
    : 0;
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL && process.env.GEMINI_ENABLED !== 'false'),
    sarvamConfigured: Boolean(process.env.SARVAM_API_KEY),
    sttProvider: process.env.STT_PROVIDER || (process.env.SARVAM_API_KEY ? 'sarvam' : 'webspeech'),
    ttsProvider: process.env.TTS_PROVIDER || (process.env.SARVAM_API_KEY ? 'sarvam' : 'browser'),
    speaker: process.env.SARVAM_TTS_SPEAKER || 'priya',
    ttsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    cachedClipCount: clipCount,
    cacheManifestAvailable: fs.existsSync(path.join(cacheDir, 'manifest.json')),
    airportCount: flightAirports.length,
    inventoryCoverage: flightCoverageReport(today, 180)
  });
});

app.get('/api/config', optionalAuth, (req, res) => {
  const hasSarvam = Boolean(process.env.SARVAM_API_KEY);
  const offlineDemoMode = !hasSarvam;

  const configuredStt = process.env.STT_PROVIDER;
  const stt =
    configuredStt === 'webspeech' || isSarvamSttInCooldown()
      ? 'web-speech'
      : configuredStt || (hasSarvam ? 'sarvam' : 'web-speech');
  const tts = process.env.TTS_PROVIDER || (hasSarvam ? 'sarvam' : 'browser');
  const llm = process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL && process.env.GEMINI_ENABLED !== 'false' ? 'gemini' : 'local';
  const voiceSettings = getVoiceSettings(req.user?.id);

  res.json({
    offlineDemoMode,
    sttProvider: stt,
    ttsProvider: tts,
    llmProvider: llm,
    ttsModel: ttsProvider instanceof SarvamTtsProvider ? ttsProvider.getModel() : 'bulbul:v3',
    defaultSpeaker: voiceSettings.selectedSpeaker,
    defaultPace: voiceSettings.pace,
    vocabulary,
    stations,
    testRoutes: TEST_ROUTES,
    trains,
    flights
  });
});

// Voices catalogue endpoint
app.get('/api/voices', optionalAuth, (req, res) => {
  const model = ttsProvider instanceof SarvamTtsProvider ? ttsProvider.getModel() : 'bulbul:v3';
  const voiceSettings = getVoiceSettings(req.user?.id);

  res.json({
    provider: 'sarvam',
    model,
    defaultSpeaker: voiceSettings.selectedSpeaker,
    defaultPace: voiceSettings.pace,
    languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'],
    voices: SARVAM_VOICES
  });
});

// Per-user persisted Voice Settings endpoints
app.get('/api/settings/voice', requireAuth, (req, res) => {
  const settings = getVoiceSettings(req.user!.id);
  res.json(settings);
});

app.post('/api/settings/voice', requireAuth, (req, res, next) => {
  try {
    const body = req.body || {};
    const current = getVoiceSettings(req.user!.id);

    const rawSpeaker =
      body.selectedSpeaker !== undefined &&
      body.selectedSpeaker !== null &&
      (typeof body.selectedSpeaker !== 'string' || body.selectedSpeaker.trim().length > 0)
        ? body.selectedSpeaker
        : body.speaker;
    const selectedSpeaker = validateOptionalSpeaker(rawSpeaker);
    const pace =
      body.pace !== undefined
        ? parseBoundedNumber(body.pace, 'pace', 0.5, 2.0, current.pace)
        : undefined;

    if (body.model !== undefined && typeof body.model !== 'string') {
      throw new ValidationError('model must be a string');
    }

    const saved = upsertVoiceSettings(req.user!.id, {
      selectedSpeaker,
      pace,
      model: 'bulbul:v3'
    });

    res.json({
      ok: true,
      ...saved,
      settings: saved
    });
  } catch (err) {
    next(err);
  }
});

// Short sample preview endpoint (public)
const PREVIEW_TEXTS: Record<Language, string> = {
  en: 'Hello! I am your VoiceYatra travel assistant.',
  hi: 'नमस्ते! मैं आपका वॉइसयात्रा सहायक हूँ।',
  bn: 'নমস্কার! আমি আপনার ভয়েসযাত্রা সহকারী।',
  ta: 'வணக்கம்! நான் உங்கள் வாய்ஸ்யாத்ரா உதவியாளர்.',
  te: 'నమస్కారం! నేను మీ వాయిస్ యాత్ర సహాయకుడిని.'
};

app.get('/api/tts/preview', optionalAuth, async (req, res, next) => {
  try {
    const defaults = getVoiceSettings(req.user?.id);
    const language = requireLanguage(req.query.language, 'en');
    const speaker = validateOptionalSpeaker(req.query.speaker) || defaults.selectedSpeaker;
    const pace = parseBoundedNumber(req.query.pace, 'pace', 0.5, 2.0, defaults.pace);
    const sampleText = PREVIEW_TEXTS[language] || PREVIEW_TEXTS.en;
    await handleTtsStream(sampleText, language, speaker, pace, res);
  } catch (err) {
    next(err);
  }
});

// Session inspection & deletion with strict user_id ownership
app.get('/api/sessions/:id', requireAuth, (req, res, next) => {
  try {
    const id = requireSafeId(req.params.id, 'sessionId');
    const stored = getBookingSessionById(id);
    if (!stored) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found' });
    }
    if (stored.userId !== req.user!.id) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
    }
    return res.json({
      id: stored.id,
      stateVersion: stored.stateVersion,
      session: stored.session
    });
  } catch (err) {
    next(err);
  }
});

function handleDeleteSession(req: Request, res: Response, next: NextFunction) {
  try {
    const id = requireSafeId(req.params.id, 'sessionId');
    const stored = getBookingSessionById(id);
    if (!stored) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found' });
    }
    if (stored.userId !== req.user!.id) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
    }
    deleteBookingSession(id, req.user!.id);
    return res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

app.delete('/api/sessions/:id', requireAuth, handleDeleteSession);
app.delete('/api/session/:id', requireAuth, handleDeleteSession);

// STT Endpoint (authenticated)
app.post('/api/stt', requireAuth, upload.single('audio'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'audio required' });
    }

    const mime = (req.file.mimetype || '').toLowerCase();
    const isAllowedAudioMime =
      mime.startsWith('audio/') || mime === 'application/octet-stream' || mime === 'video/webm';
    if (!isAllowedAudioMime) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid audio MIME type' });
    }

    const rawLang = typeof req.body?.language === 'string' ? req.body.language.trim() : '';
    let sessionLanguage = 'unknown';
    if (rawLang && rawLang !== 'unknown') {
      sessionLanguage = VALID_LANGUAGES.has(rawLang as Language)
        ? rawLang
        : (() => {
            throw new ValidationError('language must be one of: en, hi, bn, ta, unknown');
          })();
    }

    if (!process.env.SARVAM_API_KEY) {
      safeLog.warn('STT_PROVIDER_FALLBACK', { provider: 'web-speech', language: sessionLanguage, cached: false, fallbackReason: 'SARVAM_API_KEY is not configured' });
      return res.status(503).json({
        error: 'Voice service key is not configured on the server.',
        code: 'STT_NOT_CONFIGURED',
        fallback: true
      });
    }

    if (isSarvamSttInCooldown()) {
      return res.status(503).json({
        error: sarvamSttUnavailableReason || 'Sarvam speech credits exhausted; using browser speech.',
        code: 'STT_QUOTA_EXHAUSTED',
        fallback: true
      });
    }

    try {
      const result = await sttProvider.transcribe(req.file, sessionLanguage);
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'unknown';
      if (msg.includes('status 400') || msg.includes('audio format')) {
        return res.json({
          text: '',
          language: sessionLanguage !== 'unknown' ? sessionLanguage : 'en',
          provider: 'sarvam',
          latencyMs: 0
        });
      }

      if (msg.includes('status 402') || msg.includes('status 401') || msg.includes('status 403') || msg.includes('status 429')) {
        const cooldownMs = msg.includes('status 429') ? 60_000 : 10 * 60_000;
        sarvamSttUnavailableUntil = Date.now() + cooldownMs;
        sarvamSttUnavailableReason = msg.includes('status 402')
          ? 'Sarvam STT quota exhausted; falling back to browser speech.'
          : 'Sarvam STT temporarily unavailable; falling back to browser speech.';
        safeLog.warn('STT_PROVIDER_FALLBACK', { provider: 'web-speech', language: sessionLanguage, cached: false, fallbackReason: sarvamSttUnavailableReason });
        return res.status(503).json({
          error: sarvamSttUnavailableReason,
          code: 'STT_QUOTA_EXHAUSTED',
          fallback: true
        });
      }

      safeLog.error('STT_ROUTE_ERROR', { status: 502, err: error });
      return res.status(502).json({
        error: 'Transcription failed. Fall back to Web Speech.',
        fallback: true
      });
    }
  } catch (err) {
    return next(err);
  } finally {
    // Ensure memory buffer is wiped immediately (no audio retained)
    if (req.file) {
      req.file.buffer = Buffer.alloc(0);
    }
  }
});

// TTS Endpoint (authenticated)
app.post('/api/tts', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const userVoice = getVoiceSettings(req.user!.id);
    const text = requireNonEmptyString(body.text, 'text', 3500);
    const language = requireLanguage(body.language, 'en');
    const speaker = validateOptionalSpeaker(body.speaker) || userVoice.selectedSpeaker;
    const pace = parseBoundedNumber(body.pace, 'pace', 0.5, 2.0, userVoice.pace);

    if (!process.env.SARVAM_API_KEY) {
      return res.status(503).json({
        fallback: true,
        error: 'Sarvam TTS key not configured. Using browser voice fallback.'
      });
    }

    try {
      const result = await ttsProvider.synthesize(text, language, { speaker, pace });
      safeLog.info('TTS_CLIP_READY', { provider: result.provider, speaker, model: userVoice.model, language, languageCode: sarvamLanguageCode(language), pace, cached: result.cached, fallbackReason: null, durationMs: result.latencyMs });
      return res.json({ ...result, model: userVoice.model, speaker, languageCode: sarvamLanguageCode(language) });
    } catch (err: unknown) {
      safeLog.error('TTS_ROUTE_ERROR', { status: 502, err });
      safeLog.warn('TTS_CLIP_FALLBACK', { provider: 'browser', speaker: 'browser-default', language, languageCode: sarvamLanguageCode(language), pace, cached: false, fallbackReason: 'Sarvam TTS request failed' });
      return res.status(502).json({
        fallback: true,
        error: 'Sarvam TTS error'
      });
    }
  } catch (err) {
    return next(err);
  }
});

// Binary Streaming TTS Endpoint (Transfer-Encoding: chunked, raw audio/mpeg)
async function handleTtsStream(
  text: string,
  language: Language,
  speaker: string | undefined,
  pace: number,
  res: express.Response
) {
  const startedAt = Date.now();
  if (!text?.trim()) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'text required' });
  }

  if (ttsProvider instanceof SarvamTtsProvider) {
    const chosenSpeaker = ttsProvider.getSpeaker(language, speaker);
    const cachedBuf = ttsProvider.getCachedBuffer(text, language, chosenSpeaker, pace);
    if (cachedBuf) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-Cache', 'HIT');
      safeLog.info('TTS_CLIP_READY', { provider: 'sarvam', speaker: chosenSpeaker, model: ttsProvider.getModel(), language, languageCode: sarvamLanguageCode(language), pace, cached: true, fallbackReason: null, durationMs: 0 });
      return res.end(cachedBuf);
    }
  }

  if (!process.env.SARVAM_API_KEY) {
      safeLog.warn('TTS_CLIP_FALLBACK', { provider: 'browser', speaker: speaker || 'browser-default', model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3', language, languageCode: locale[language], pace, cached: false, fallbackReason: 'SARVAM_API_KEY is not configured', durationMs: Date.now() - startedAt });
    return res.status(503).send('Sarvam key not configured');
  }

  if (ttsProvider instanceof SarvamTtsProvider) {
    try {
      const chosenSpeaker = ttsProvider.getSpeaker(language, speaker);
      const sarvamRes = await ttsProvider.fetchStream(text, language, { speaker: chosenSpeaker, pace });
      if (!sarvamRes.ok) {
        const errText = await sarvamRes.text();
        safeLog.error('TTS_STREAM_UPSTREAM_ERROR', {
          status: sarvamRes.status,
          error: errText
        });
        safeLog.warn('TTS_CLIP_FALLBACK', { provider: 'browser', speaker: chosenSpeaker, model: ttsProvider.getModel(), language, languageCode: sarvamLanguageCode(language), pace, cached: false, fallbackReason: `Sarvam HTTP ${sarvamRes.status}`, durationMs: Date.now() - startedAt });
        return res.status(sarvamRes.status).json({ error: 'TTS_STREAM_ERROR', message: 'TTS stream failed' });
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Transfer-Encoding', 'chunked');
      res.setHeader('X-Cache', 'MISS');
      safeLog.info('TTS_CLIP_READY', { provider: 'sarvam', speaker: chosenSpeaker, model: ttsProvider.getModel(), language, languageCode: sarvamLanguageCode(language), pace, cached: false, fallbackReason: null, durationMs: Date.now() - startedAt });
      if (sarvamRes.body) {
        const nodeStream = Readable.fromWeb(sarvamRes.body as any);
        const chunks: Buffer[] = [];
        nodeStream.on('data', chunk => chunks.push(Buffer.from(chunk)));
        nodeStream.on('end', () => {
          try {
            const full = Buffer.concat(chunks);
            const diskPath = ttsProvider.getCachePath(text, language, chosenSpeaker, pace);
            fs.writeFileSync(diskPath, full);
          } catch {}
        });
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch (err: unknown) {
      safeLog.error('TTS_STREAM_PIPE_ERROR', { err });
      safeLog.warn('TTS_CLIP_FALLBACK', { provider: 'browser', speaker, model: ttsProvider instanceof SarvamTtsProvider ? ttsProvider.getModel() : process.env.SARVAM_TTS_MODEL || 'bulbul:v3', language, languageCode: sarvamLanguageCode(language), pace, cached: false, fallbackReason: 'Sarvam stream request failed or timed out', durationMs: Date.now() - startedAt });
      if (!res.headersSent) res.status(502).send('Streaming error');
      else res.end();
    }
  } else {
    res.status(503).send('Streaming not supported on current TTS provider');
  }
}

app.get('/api/tts/stream', requireAuth, async (req, res, next) => {
  try {
    const userVoice = getVoiceSettings(req.user!.id);
    const text = requireNonEmptyString(req.query.text, 'text', 3500);
    const language = requireLanguage(req.query.language, 'en');
    const speaker = validateOptionalSpeaker(req.query.speaker) || userVoice.selectedSpeaker;
    const pace = parseBoundedNumber(req.query.pace, 'pace', 0.5, 2.0, userVoice.pace);
    await handleTtsStream(text, language, speaker, pace, res);
  } catch (err) {
    next(err);
  }
});

app.post('/api/tts/stream', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const userVoice = getVoiceSettings(req.user!.id);
    const text = requireNonEmptyString(body.text, 'text', 3500);
    const language = requireLanguage(body.language, 'en');
    const speaker = validateOptionalSpeaker(body.speaker) || userVoice.selectedSpeaker;
    const pace = parseBoundedNumber(body.pace, 'pace', 0.5, 2.0, userVoice.pace);
    await handleTtsStream(text, language, speaker, pace, res);
  } catch (err) {
    next(err);
  }
});

// Turn Endpoint with DB-authoritative Session & Spoken Text Synthesis
app.post('/api/turn', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const userId = req.user!.id;
    const userVoice = getVoiceSettings(userId);

    const text = requireNonEmptyString(body.text, 'text', 2000);
    const language = requireLanguage(body.language, req.user!.preferredLanguage);
    const requestedSpeaker = validateOptionalSpeaker(body.speaker);
    const requestedPace =
      body.pace !== undefined
        ? parseBoundedNumber(body.pace, 'pace', 0.5, 2.0, userVoice.pace)
        : undefined;

    // Never trust req.body.session; load authoritative session from SQLite
    let active: Session;
    let expectedVersion: number|undefined;
    if (body.sessionId !== undefined && body.sessionId !== null && body.sessionId !== '') {
      const sessionId = requireSafeId(body.sessionId, 'sessionId');
      const stored = getBookingSessionById(sessionId);
      if (!stored) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found' });
      }
      if (stored.userId !== userId) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
      }
      expectedVersion=stored.stateVersion;
      active = stored.session;
      if (body.languageOverride === true) active.language = language;
    } else {
      active = newSession(language);
    }

    const {turn: parsed, mode: agentMode, telemetry: interpreterTelemetry} = await planTurn(active,text);
    const result = transition(active, text, parsed, searchInventory);

    let extra: Record<string, unknown> = {};
    if (result.recoveryChoices?.length) extra.recoveryChoices = result.recoveryChoices;
    if (result.action === 'date-range-search' && result.session.trip.dateRange) {
      const { start, end } = result.session.trip.dateRange;
      const strip = buildDateAvailability(result.session.trip, start, end, searchInventory);
      extra.dateAvailability = strip;
      extra.recoveryChoices = strip.filter(day => day.available).map(day => ({ label: `${dateLabel(day.date, result.session.language)} · ${day.class} · ₹${day.cheapestFare}`, utterance: day.date }));
      if (!strip.some(day => day.available)) {
        result.reply = recoverFromEmptySearch(result.session, explainInventoryMiss(result.session.trip));
        result.action = 'unavailable'; result.promptKey = 'emptySearch';
      } else {
        result.reply = say(result.session.language, 'dateRangeResults', { start: dateLabel(start, result.session.language), end: dateLabel(end, result.session.language) });
        result.session.lastReply = result.reply;
      }
    }
    if (['availability','select-train','flight-options','train-selected','flight-selected'].includes(result.action)) {
      const options = searchInventory(result.session.trip);
      extra.options = options;
      result.session.bookingState.availableOptions = options;
      const selected = ['train-selected','flight-selected'].includes(result.action);
      if (!options.length || (selected && !options.some(x=>x.name===result.session.trip.train))) {
        result.reply = recoverFromEmptySearch(result.session, explainInventoryMiss(result.session.trip));
        result.action='unavailable';
        result.promptKey='emptySearch';
        extra.recoveryChoices = recoveryChoicesFor(result.session.trip);
      }
      if (agentMode === 'gemini' && ['availability', 'flight-options'].includes(result.action)) {
        result.reply = await explainVerifiedSearch(result.session.language, options.length, result.reply, result.session.id);
        result.session.lastReply = result.reply;
      }
    }
    if (result.action === 'unavailable' && !extra.recoveryChoices) {
      result.reply = recoverFromEmptySearch(result.session, explainInventoryMiss(result.session.trip));
      result.session.lastReply = result.reply;
      extra.recoveryChoices = recoveryChoicesFor(result.session.trip);
    }
    if (result.action === 'alert' && result.alert) {
      const savedAlert = createAlert({
        id: crypto.randomUUID(),
        userId,
        sessionId: result.session.id,
        bookingType: result.session.trip.kind,
        origin: result.alert.source || result.session.trip.source || '',
        destination: result.alert.destination || result.session.trip.destination || '',
        travelDate: result.alert.date || result.session.trip.date || '',
        opensAt: result.alert.opensAt
      });
      await notifyAdapter.schedule(result.alert);
      extra.alert = savedAlert;
    }

    // Persist updated session to SQLite
    const { stateVersion } = upsertBookingSession({
      id: result.session.id,
      userId,
      session: result.session,
      expectedVersion
    });

    const lang = result.session.language;
    const chosenSpeaker = requestedSpeaker || userVoice.selectedSpeaker || 'priya';
    const chosenPace = requestedPace ?? userVoice.pace;
    result.session.voiceProfile = { speaker: chosenSpeaker, model: userVoice.model, pace: chosenPace, languageCode: sarvamLanguageCode(lang) };
    // Session history is capped for prompt context, so its length stops
    // advancing and would pin repeated questions to one spoken variant.
    // The DB session version is monotonic for the whole conversation.
    const variantIndex = Math.max(0, stateVersion - 1);
    let replyText = result.reply;
    const acknowledgementPrefix = result.reply.match(/^((?:Got it\b|I noted\b|Understood\b|Okay\b|Sure\b|Found\b|समझ गया|समझा|ठीक है|ज़रूर|बिल्कुल|বুঝেছি|ঠিক আছে|অবশ্যই|சரி|புரிந்தது|நிச்சயம்)[^.!?।]*[.!?।])/iu)?.[1];
    const acknowledgementAtStart = /^(?:Got it\b|I noted\b|Understood\b|Okay\b|Sure\b|Found\b|समझ|ठीक|ज़रूर|बिल्कुल|বুঝেছি|ঠিক|অবশ্যই|சரி|புரிந்தது|நிச்சயம்)/iu;
    const deterministicPromptKeys = ['originRange', 'originRetry', 'originChips', 'originDefault', 'switchTrainAck', 'switchFlightAck', 'classCaptured', 'dateRangeResults', 'languageSwitched'];
    const useGeminiPhrase = geminiPhrasedAct(result) &&
      !deterministicPromptKeys.includes(result.promptKey ?? '') &&
      (result.action === 'mode-switch' || !hasConversationalVariant(lang, result.promptKey ?? ''));
    if (useGeminiPhrase) {
      const phrased = await phraseControllerReply(lang, result.promptKey ?? result.action, factsForControllerReply(result), result.reply, result.session.id);
      replyText = phrased.text;
      if (phrased.quotaLimit) {
        interpreterTelemetry.quotaLimit = true;
        interpreterTelemetry.quotaError = phrased.quotaError;
        interpreterTelemetry.circuitOpenUntil = phrased.circuitOpenUntil;
        interpreterTelemetry.fallbackReason = phrased.fallbackReason ?? 'Gemini limit; local wording used';
      }
      if (phrased.callCapReached) interpreterTelemetry.callCapReached = true;
    }
    if (acknowledgementPrefix && !acknowledgementAtStart.test(replyText)) {
      replyText = `${acknowledgementPrefix} ${replyText}`;
    }
    const geminiStatus = geminiSessionStatus(result.session.id);
    if (geminiStatus.quotaLimit) {
      interpreterTelemetry.quotaLimit = true;
      interpreterTelemetry.circuitOpenUntil = geminiStatus.circuitOpenUntil;
      interpreterTelemetry.model ??= geminiStatus.model;
      interpreterTelemetry.fallbackReason ??= 'Gemini limit; local path active';
    }
    if (geminiStatus.callCapReached) interpreterTelemetry.callCapReached = true;
    const displayReply = !useGeminiPhrase && !acknowledgementPrefix && result.promptKey && hasConversationalVariant(lang, result.promptKey)
      ? saySpoken(lang, result.promptKey, {}, variantIndex)
      : replyText;
    const textToSpeak = formatForSpeech(displayReply, lang);
    const spokenReply = textToSpeak;
    const streamUrl = `/api/tts/stream?text=${encodeURIComponent(textToSpeak)}&language=${lang}&speaker=${encodeURIComponent(chosenSpeaker)}&pace=${chosenPace}`;
    let audioBase64: string | undefined;
    let audioCached: boolean | undefined;
    let audioProvider: 'sarvam' | 'browser';
    let audioSpeaker: string;
    let audioFallbackReason: string | undefined;
    if (ttsProvider instanceof SarvamTtsProvider && process.env.SARVAM_API_KEY) {
      audioProvider = 'sarvam';
      audioSpeaker = ttsProvider.getSpeaker(lang, chosenSpeaker);
      audioCached = Boolean(ttsProvider.getCachedBuffer(textToSpeak, lang, audioSpeaker, chosenPace));
      safeLog.info('TTS_CLIP_REQUESTED', { provider: audioProvider, speaker: audioSpeaker, language: lang, languageCode: sarvamLanguageCode(lang), pace: chosenPace, cached: audioCached, fallbackReason: null });
    } else {
      audioProvider = 'browser';
      audioSpeaker = 'browser-default';
      audioCached = false;
      audioFallbackReason = 'Sarvam TTS is not configured; browser synthesis is active';
      safeLog.warn('TTS_CLIP_FALLBACK', { provider: audioProvider, speaker: audioSpeaker, language: lang, languageCode: locale[lang], pace: chosenPace, cached: false, fallbackReason: audioFallbackReason });
    }

    const knownNames: string[] = [];
    if (result.session.trip.passengerName) knownNames.push(result.session.trip.passengerName);
    if (Array.isArray(result.session.bookingState?.passengers)) {
      for (const p of result.session.bookingState.passengers) {
        if (p?.name) knownNames.push(p.name);
      }
    }

    const safeDebug = redactValue(
      {
        at: new Date().toISOString(),
        intent: parsed.intent,
        slots: parsed.slots,
        language: result.session.language,
        state: result.session.state,
        confidence: parsed.confidence,
        interpreterTelemetry: {
          ...interpreterTelemetry,
          extractedSlots: { ...interpreterTelemetry.extractedSlots }
        },
        controllerDecision: { action: result.action, promptKey: result.promptKey, state: result.session.state, mode: result.session.trip.kind,
          source: result.session.trip.source, destination: result.session.trip.destination, date: result.session.trip.date,
          passengers: result.session.trip.passengerCount, travelClass: result.session.trip.class },
        speaker: chosenSpeaker,
        pace: chosenPace
      },
      knownNames
    );

    safeLog.info(
      'TURN_PROCESSED',
      {
        sessionId: result.session.id,
        stateVersion,
        interpreter: interpreterTelemetry.interpreter,
        latencyMs: interpreterTelemetry.latencyMs,
        schemaValidated: interpreterTelemetry.schemaValidated,
        repairRetry: interpreterTelemetry.repairRetry,
        fallbackReason: interpreterTelemetry.fallbackReason,
        extractedSlots: interpreterTelemetry.extractedSlots,
        interpreterTelemetry: {
          ...interpreterTelemetry,
          extractedSlots: { ...interpreterTelemetry.extractedSlots }
        },
        controllerDecision: {
          action: result.action,
          promptKey: result.promptKey,
          state: result.session.state,
          mode: result.session.trip.kind,
          source: result.session.trip.source,
          destination: result.session.trip.destination,
          date: result.session.trip.date,
          dateRange: result.session.trip.dateRange,
          passengers: result.session.trip.passengerCount,
          travelClass: result.session.trip.class
        },
        intent: parsed.intent,
        language: result.session.language,
        state: result.session.state,
        confidence: parsed.confidence,
        speaker: chosenSpeaker,
        pace: chosenPace
      },
      knownNames
    );

    const expectsUserResponse = computeExpectsUserResponse({
      state: result.session.state,
      action: result.action,
      promptKey: result.promptKey
    });
    const micPolicy: 'auto' | 'manual' = expectsUserResponse ? 'auto' : 'manual';

    return res.json({
      agentMode,
      telemetry: interpreterTelemetry,
      session: result.session,
      sessionId: result.session.id,
      stateVersion,
      reply: displayReply,
      spokenReply,
      expectsUserResponse,
      micPolicy,
      streamUrl: audioProvider === 'browser' ? undefined : streamUrl,
      audioBase64,
      audioCached,
      audioProvider,
      audioSpeaker,
      audioFallbackReason,
      speaker: chosenSpeaker,
      pace: chosenPace,
      model: userVoice.model,
      action: result.action,
      fallback: result.fallback,
      debug: safeDebug,
      ...extra
    });
  } catch (err) {
    return next(err);
  }
});

// Production serves the same client build that generated /api/version.
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(process.cwd(), 'client/dist');
  app.use(express.static(clientDist, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html') || filePath.endsWith('service-worker.js') || filePath.endsWith('build-info.json')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  }));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Global error-handling middleware
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ValidationError) {
    return res.status(400).json({
      error: err.code,
      message: err.message
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      error: 'INVALID_JSON',
      message: 'Malformed JSON request body'
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'FILE_TOO_LARGE',
        message: 'Uploaded audio exceeds 25MB limit'
      });
    }
    return res.status(400).json({
      error: 'UPLOAD_ERROR',
      message: 'Invalid audio upload'
    });
  }

  if (
    err &&
    typeof err === 'object' &&
    ((err as { type?: unknown }).type === 'entity.too.large' ||
      (err as { status?: unknown }).status === 413 ||
      (err as { statusCode?: unknown }).statusCode === 413)
  ) {
    return res.status(413).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: 'Request payload exceeds size limit'
    });
  }

  if (err instanceof Error && err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({
      error: 'CORS_NOT_ALLOWED',
      message: 'Origin not allowed'
    });
  }

  safeLog.error('UNHANDLED_SERVER_ERROR', { err });
  return res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'An internal server error occurred'
  });
});

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isMainModule =
  entryPath === path.resolve(fileURLToPath(import.meta.url)) &&
  process.env.NODE_ENV !== 'test';

if (isMainModule) {
  getAuthSecret();
  initDatabase();
  const port = Number(process.env.PORT || 3001);
  app.listen(port, '0.0.0.0', () => {
    const providerNotice = process.env.SARVAM_API_KEY
      ? 'Sarvam AI enabled (Saaras v4 STT, Bulbul TTS)'
      : 'keyless offline demo mode';
    safeLog.info('SERVER_STARTED', { port, providerNotice });
  });
}
