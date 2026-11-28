import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { understand, localUnderstand } from './understanding.js';
import { newSession, transition, type Session, type Turn } from './stateMachine.js';
import { SarvamSttProvider, type SttProvider } from './adapters/SttProvider.js';
import { SarvamTtsProvider, BrowserTtsProvider, SARVAM_VOICES, type TtsProvider } from './adapters/TtsProvider.js';
import { MockTrainAdapter } from './adapters/TrainAdapter.js';
import { MockFlightAdapter } from './adapters/FlightAdapter.js';
import { LocalNotifyAdapter } from './adapters/NotifyAdapter.js';
import { vocabulary, trains, flights, stations } from './mockData.js';
import { saySpoken, formatForSpeech, spokenPrompts, type Language } from './prompts.js';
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

const trainAdapter = new MockTrainAdapter();
const flightAdapter = new MockFlightAdapter();
const notifyAdapter = new LocalNotifyAdapter();

// Initialize Speech Providers based on environment (Sarvam AI only)
const sttProvider: SttProvider = process.env.SARVAM_API_KEY
  ? new SarvamSttProvider()
  : new SarvamSttProvider('dummy-keyless');

const ttsProvider: TtsProvider = process.env.SARVAM_API_KEY
  ? new SarvamTtsProvider()
  : new BrowserTtsProvider();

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

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/config', optionalAuth, (req, res) => {
  const hasSarvam = Boolean(process.env.SARVAM_API_KEY);
  const offlineDemoMode = !hasSarvam;

  const stt = process.env.STT_PROVIDER || (hasSarvam ? 'sarvam' : 'web-speech');
  const tts = process.env.TTS_PROVIDER || (hasSarvam ? 'sarvam' : 'browser');
  const llm = process.env.LLM_PROVIDER || (hasSarvam ? 'sarvam' : 'local');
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
            throw new ValidationError('language must be one of: en, hi, bn, ta, te, unknown');
          })();
    }

    if (!process.env.SARVAM_API_KEY) {
      return res.status(503).json({
        error: 'No server-side STT key configured. Use Web Speech fallback.',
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
      return res.json(result);
    } catch (err: unknown) {
      safeLog.error('TTS_ROUTE_ERROR', { status: 502, err });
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
  if (!text?.trim()) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'text required' });
  }

  if (ttsProvider instanceof SarvamTtsProvider) {
    const chosenSpeaker = ttsProvider.getSpeaker(language, speaker);
    const cachedBuf = ttsProvider.getCachedBuffer(text, language, chosenSpeaker, pace);
    if (cachedBuf) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('X-Cache', 'HIT');
      return res.end(cachedBuf);
    }
  }

  if (!process.env.SARVAM_API_KEY) {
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
        return res.status(sarvamRes.status).json({ error: 'TTS_STREAM_ERROR', message: 'TTS stream failed' });
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Transfer-Encoding', 'chunked');
      res.setHeader('X-Cache', 'MISS');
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
    if (body.sessionId !== undefined && body.sessionId !== null && body.sessionId !== '') {
      const sessionId = requireSafeId(body.sessionId, 'sessionId');
      const stored = getBookingSessionById(sessionId);
      if (!stored) {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Session not found' });
      }
      if (stored.userId !== userId) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
      }
      active = stored.session;
    } else {
      active = newSession(language);
    }

    let parsed: Turn;
    try {
      parsed = await understand(text, active.language);
    } catch (error) {
      safeLog.error('UNDERSTANDING_ERROR', { err: error });
      parsed = localUnderstand(text, active.language);
    }

    const result = transition(active, text, parsed);

    let extra: Record<string, unknown> = {};
    if (result.action === 'availability') {
      extra.options = await trainAdapter.search(
        result.session.trip.source!,
        result.session.trip.destination!,
        result.session.trip.date!
      );
    }
    if (result.action === 'delay') {
      extra.delay = await trainAdapter.delay(text);
    }
    if (result.action === 'flight-options') {
      extra.options = await flightAdapter.search(
        result.session.trip.source!,
        result.session.trip.destination!,
        result.session.trip.date!
      );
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
      session: result.session
    });

    // Generate natural spoken text (<20 words, no symbols, spelled PNR)
    const lang = result.session.language;
    const t = result.session.trip;

    const actionToKey: Record<string, string> = {
      alert: 'alertDone',
      delay: 'delay',
      'flight-options': 'flight',
      'flight-selected': 'askName',
      'select-train': 'chooseTrain',
      'train-selected': 'trainConfirm',
      passenger: 'askName',
      spell: 'spell',
      'spell-correction': 'spellAgain',
      age: 'askAge',
      'age-confirm': 'confirmAge',
      gender: 'askGender',
      'gender-confirm': 'confirmGender',
      summary: 'summary',
      booked: 'booked',
      language: 'languageAsk',
      'language-confirm': 'languageAsk',
      'not-open': 'notOpen',
      availability: 'availability',
      route: !t.source ? 'askSource' : !t.destination ? 'askDestination' : !t.date ? 'askDate' : 'askConfirmRoute'
    };

    const stateToKey: Record<string, string> = {
      S1: !t.source ? 'askSource' : !t.destination ? 'askDestination' : !t.date ? 'askDate' : 'askConfirmRoute',
      S1_CONFIRM: 'askConfirmRoute',
      S2: 'availability',
      S3: 'notOpen',
      S4: 'chooseTrain',
      S4_CONFIRM: 'trainConfirm',
      S5_NAME: 'askName',
      S5_NAME_CONFIRM: 'spell',
      S5_AGE: 'askAge',
      S5_AGE_CONFIRM: 'confirmAge',
      S5_GENDER: 'askGender',
      S5_GENDER_CONFIRM: 'confirmGender',
      S6: 'summary',
      S7: 'booked',
      S8: 'delay',
      S9: 'flight',
      CANCEL_CONFIRM: 'cancelAsk'
    };

    const promptKey =
      (result as any).promptKey ||
      actionToKey[result.action] ||
      (result.action !== 'none' ? stateToKey[result.session.state] : undefined);
    let spokenReply = '';
    if (promptKey && spokenPrompts[lang]?.[promptKey]) {
      spokenReply = saySpoken(lang, promptKey, {
        source: t.source,
        destination: t.destination,
        date: t.date,
        passengers: t.passengerCount || 1,
        current: (result.session.bookingState?.currentPassengerIndex || 0) + 1,
        total: result.session.bookingState?.passengerCount || 1,
        count: 3,
        train: t.train || 'Rajdhani Express',
        class: t.class || '3AC',
        name: t.passengerName,
        age: t.age,
        gender: t.gender,
        fare: t.fare || 1850,
        pnr: t.pnr,
        airline: t.train || 'IndiGo',
        time: '06:10',
        delay: 25,
        platform: 9,
        letters: t.passengerName?.split(/\s+/).map(w => [...w].join('-')).join(', ')
      });
    }

    if (!spokenReply || spokenReply === promptKey || spokenReply.startsWith('S') || spokenReply.length < 5) {
      spokenReply = formatForSpeech(result.reply, lang);
    }

    const chosenSpeaker = requestedSpeaker || userVoice.selectedSpeaker || 'priya';
    const chosenPace = requestedPace ?? userVoice.pace;

    const textToSpeak = spokenReply || formatForSpeech(result.reply, lang);
    const streamUrl = `/api/tts/stream?text=${encodeURIComponent(textToSpeak)}&language=${lang}&speaker=${encodeURIComponent(chosenSpeaker)}&pace=${chosenPace}`;
    let audioBase64: string | undefined;
    if (process.env.SARVAM_API_KEY) {
      try {
        const ttsRes = await ttsProvider.synthesize(textToSpeak, lang, { speaker: chosenSpeaker, pace: chosenPace });
        audioBase64 = ttsRes.audioBase64;
      } catch {
        // Non-blocking; client will use browser voice fallback
      }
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
        intent: parsed.intent,
        language: result.session.language,
        state: result.session.state,
        confidence: parsed.confidence,
        speaker: chosenSpeaker,
        pace: chosenPace
      },
      knownNames
    );

    return res.json({
      session: result.session,
      sessionId: result.session.id,
      stateVersion,
      reply: result.reply,
      spokenReply,
      streamUrl,
      audioBase64,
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
