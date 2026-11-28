import 'dotenv/config';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { understand, localUnderstand } from './understanding.js';
import { newSession, transition, type Session, type Turn } from './stateMachine.js';
import { SarvamSttProvider, WhisperSttProvider, type SttProvider } from './adapters/SttProvider.js';
import { SarvamTtsProvider, BrowserTtsProvider, SARVAM_VOICES, type TtsProvider } from './adapters/TtsProvider.js';
import { MockTrainAdapter } from './adapters/TrainAdapter.js';
import { MockFlightAdapter } from './adapters/FlightAdapter.js';
import { LocalNotifyAdapter } from './adapters/NotifyAdapter.js';
import { vocabulary, trains, flights, stations } from './mockData.js';
import { saySpoken, formatForSpeech, spokenPrompts, type Language } from './prompts.js';

export const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// 25MB in-memory upload limit; discarded immediately after transcription
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

const sessions = new Map<string, Session>();
const trainAdapter = new MockTrainAdapter();
const flightAdapter = new MockFlightAdapter();
const notifyAdapter = new LocalNotifyAdapter();

// Initialize Speech Providers based on environment
const sttProvider: SttProvider = process.env.SARVAM_API_KEY
  ? new SarvamSttProvider()
  : process.env.GROQ_API_KEY
  ? new WhisperSttProvider()
  : new SarvamSttProvider('dummy-keyless');

const ttsProvider: TtsProvider = process.env.SARVAM_API_KEY
  ? new SarvamTtsProvider()
  : new BrowserTtsProvider();

const masked = (text: string, knownName?: string) => {
  const safeName = knownName ? text.split(knownName).join('[name]') : text;
  return safeName.replace(/\b\d{10}\b/g, '[PNR]');
};

// Persistent voice configuration
let persistentVoiceSettings = {
  ttsProvider: 'sarvam',
  model: 'bulbul:v3',
  selectedSpeaker: process.env.SARVAM_TTS_SPEAKER || 'priya',
  pace: 1.0
};

app.get('/api/config', (_req, res) => {
  const hasSarvam = Boolean(process.env.SARVAM_API_KEY);
  const hasGroq = Boolean(process.env.GROQ_API_KEY);
  const offlineDemoMode = !hasSarvam && !hasGroq;

  const stt = process.env.STT_PROVIDER || (hasSarvam ? 'sarvam' : hasGroq ? 'whisper' : 'web-speech');
  const tts = process.env.TTS_PROVIDER || (hasSarvam ? 'sarvam' : 'browser');
  const llm = process.env.LLM_PROVIDER || (hasSarvam ? 'sarvam' : hasGroq ? 'groq' : 'local');

  res.json({
    offlineDemoMode,
    sttProvider: stt,
    ttsProvider: tts,
    llmProvider: llm,
    ttsModel: ttsProvider instanceof SarvamTtsProvider ? ttsProvider.getModel() : 'bulbul:v3',
    defaultSpeaker: persistentVoiceSettings.selectedSpeaker,
    defaultPace: persistentVoiceSettings.pace,
    vocabulary,
    stations,
    trains,
    flights
  });
});

// Voices catalogue endpoint (Section 4.A)
app.get('/api/voices', (_req, res) => {
  const model = ttsProvider instanceof SarvamTtsProvider ? ttsProvider.getModel() : 'bulbul:v3';
  const defaultSpeaker = persistentVoiceSettings.selectedSpeaker;
  const defaultPace = persistentVoiceSettings.pace;

  res.json({
    provider: 'sarvam',
    model,
    defaultSpeaker,
    defaultPace,
    languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'],
    voices: SARVAM_VOICES
  });
});

// Voice Settings persistence endpoint (Section 4.D & 5)
app.get('/api/settings/voice', (_req, res) => {
  res.json(persistentVoiceSettings);
});

app.post('/api/settings/voice', (req, res) => {
  const { speaker, pace, model } = req.body || {};
  if (speaker && typeof speaker === 'string') {
    const valid = SARVAM_VOICES.some(v => v.id === speaker.toLowerCase().trim());
    if (valid) persistentVoiceSettings.selectedSpeaker = speaker.toLowerCase().trim();
  }
  if (pace !== undefined && !isNaN(Number(pace))) {
    persistentVoiceSettings.pace = Math.max(0.5, Math.min(2.0, Number(pace)));
  }
  if (model && typeof model === 'string') {
    persistentVoiceSettings.model = model;
  }
  res.json({ ok: true, settings: persistentVoiceSettings });
});

// Short sample preview endpoint (Section 4.B)
const PREVIEW_TEXTS: Record<Language, string> = {
  en: 'Hello! I am your VoiceYatra travel assistant.',
  hi: 'नमस्ते! मैं आपका वॉइसयात्रा सहायक हूँ।',
  bn: 'নমস্কার! আমি আপনার ভয়েসযাত্রা সহকারী।',
  ta: 'வணக்கம்! நான் உங்கள் வாய்ஸ்யாத்ரா உதவியாளர்.',
  te: 'నమస్కారం! నేను మీ వాయిస్ యాత్ర సహాయకుడిని.'
};

app.get('/api/tts/preview', (req, res) => {
  const language = ((req.query.language as string) || 'en') as Language;
  const speaker = (req.query.speaker as string) || persistentVoiceSettings.selectedSpeaker;
  const pace = req.query.pace ? Number(req.query.pace) : persistentVoiceSettings.pace;
  const sampleText = PREVIEW_TEXTS[language] || PREVIEW_TEXTS.en;
  handleTtsStream(sampleText, language, speaker, pace, res);
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.delete('/api/session/:id', (req, res) => {
  sessions.delete(req.params.id);
  res.json({ ok: true });
});

// STT Endpoint
app.post('/api/stt', upload.single('audio'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'audio required' });
  }

  const sessionLanguage = req.body?.language || 'unknown';

  if (!process.env.SARVAM_API_KEY && !process.env.GROQ_API_KEY) {
    return res.status(503).json({
      error: 'No server-side STT key configured. Use Web Speech fallback.',
      fallback: true
    });
  }

  try {
    const result = await sttProvider.transcribe(req.file, sessionLanguage);
    res.json(result);
  } catch (error: any) {
    // If it's a short audio format error (400) or corrupt small audio chunk, return empty transcript rather than 502
    if (error?.message && (error.message.includes('status 400') || error.message.includes('audio format'))) {
      return res.json({
        text: '',
        language: sessionLanguage && sessionLanguage !== 'unknown' ? sessionLanguage : 'en',
        provider: 'sarvam',
        latencyMs: 0
      });
    }

    console.error(
      JSON.stringify({
        tag: 'STT_ROUTE_ERROR',
        message: error instanceof Error ? error.message : 'unknown',
        status: 502
      })
    );
    res.status(502).json({
      error: 'Transcription failed. Fall back to Web Speech.',
      fallback: true,
      message: error instanceof Error ? error.message : 'unknown'
    });
  } finally {
    // Ensure memory buffer is wiped immediately (no audio retained)
    if (req.file) {
      req.file.buffer = Buffer.alloc(0);
    }
  }
});

// TTS Endpoint
app.post('/api/tts', async (req, res) => {
  const { text, language = 'en', speaker, pace } = req.body as {
    text?: string;
    language?: Language;
    speaker?: string;
    pace?: number;
  };

  if (!text?.trim()) {
    return res.status(400).json({ error: 'text required' });
  }

  if (!process.env.SARVAM_API_KEY) {
    return res.status(503).json({
      fallback: true,
      error: 'Sarvam TTS key not configured. Using browser voice fallback.'
    });
  }

  try {
    const result = await ttsProvider.synthesize(text, language, { speaker, pace });
    res.json(result);
  } catch (err: any) {
    console.error(
      JSON.stringify({
        tag: 'TTS_ROUTE_ERROR',
        message: err instanceof Error ? err.message : 'unknown'
      })
    );
    res.status(502).json({
      fallback: true,
      error: 'Sarvam TTS error',
      message: err instanceof Error ? err.message : 'unknown'
    });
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
    return res.status(400).send('text required');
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
        const err = await sarvamRes.text();
        return res.status(sarvamRes.status).send(err);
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
    } catch (err: any) {
      console.error('TTS stream pipe error:', err.message);
      if (!res.headersSent) res.status(502).send('Streaming error');
      else res.end();
    }
  } else {
    res.status(503).send('Streaming not supported on current TTS provider');
  }
}

app.get('/api/tts/stream', (req, res) => {
  const text = (req.query.text as string) || '';
  const language = ((req.query.language as string) || 'en') as Language;
  const speaker = req.query.speaker as string | undefined;
  const pace = req.query.pace ? Number(req.query.pace) : 0.95;
  handleTtsStream(text, language, speaker, pace, res);
});

app.post('/api/tts/stream', (req, res) => {
  const { text, language = 'en', speaker, pace = 0.95 } = req.body || {};
  handleTtsStream(text, language, speaker, pace, res);
});

// Turn Endpoint with Spoken Text Synthesis
app.post('/api/turn', async (req, res) => {
  try {
    const {
      sessionId,
      text,
      language = 'en',
      session: incoming,
      speaker: clientSpeaker,
      pace: clientPace
    } = req.body as {
      sessionId?: string;
      text?: string;
      language?: Language;
      session?: Session;
      speaker?: string;
      pace?: number;
    };

    if (typeof text !== 'string') {
      return res.status(400).json({ error: 'text required' });
    }

    const existing = (sessionId && sessions.get(sessionId)) || incoming;
    const active = existing ?? newSession(language);
    if (incoming?.language && active.language !== incoming.language) {
      active.language = incoming.language;
    }

    let parsed: Turn;
    try {
      parsed = await understand(text, active.language);
    } catch (error) {
      console.error('understanding_error', error instanceof Error ? error.message : 'unknown');
      parsed = localUnderstand(text, active.language);
    }

    const result = transition(active, text, parsed);
    sessions.set(result.session.id, result.session);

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
      extra.alert = await notifyAdapter.schedule(result.alert);
    }

    // Generate natural spoken text (<20 words, no symbols, spelled PNR)
    const lang = result.session.language;
    const t = result.session.trip;

    // Determine prompt key corresponding to action/state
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

    const promptKey = (result as any).promptKey || actionToKey[result.action] || (result.action !== 'none' ? stateToKey[result.session.state] : undefined);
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

    // Fallback to formatting result.reply directly for natural speech
    if (!spokenReply || spokenReply === promptKey || spokenReply.startsWith('S') || spokenReply.length < 5) {
      spokenReply = formatForSpeech(result.reply, lang);
    }

    // Synthesize speech with Sarvam TTS using persistent voice configuration
    const chosenSpeaker = clientSpeaker || persistentVoiceSettings.selectedSpeaker || 'priya';
    const chosenPace = clientPace !== undefined && !isNaN(Number(clientPace)) ? Number(clientPace) : persistentVoiceSettings.pace;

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

    const debug = {
      at: new Date().toISOString(),
      transcript: masked(text, result.session.trip.passengerName),
      intent: parsed.intent,
      slots: {
        ...parsed.slots,
        passenger_name: parsed.slots.passenger_name ? '[name]' : undefined
      },
      language: result.session.language,
      state: result.session.state,
      confidence: parsed.confidence,
      speaker: chosenSpeaker,
      pace: chosenPace
    };
    console.log(JSON.stringify(debug));

    res.json({
      session: result.session,
      reply: result.reply,
      spokenReply,
      streamUrl,
      audioBase64,
      speaker: chosenSpeaker,
      pace: chosenPace,
      model: persistentVoiceSettings.model,
      action: result.action,
      fallback: result.fallback,
      debug,
      ...extra
    });
  } catch (err: any) {
    console.error('CRITICAL /api/turn ERROR:', err);
    res.status(500).json({
      error: 'Turn processing error',
      message: err instanceof Error ? err.message : 'unknown'
    });
  }
});

const port = Number(process.env.PORT || 3001);
app.listen(port, '0.0.0.0', () => {
  const providerNotice = process.env.SARVAM_API_KEY
    ? 'Sarvam AI enabled (Saaras v4 STT, Bulbul TTS)'
    : process.env.GROQ_API_KEY
    ? 'Groq enabled'
    : 'keyless offline demo mode';
  console.log(`VoiceYatra API listening on ${port}; ${providerNotice}`);
});
