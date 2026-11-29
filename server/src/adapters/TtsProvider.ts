import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Language } from '../prompts.js';
import { safeLog } from '../utils/redact.js';

export interface TtsResult {
  audioBase64: string;
  format: 'mp3' | 'wav';
  cached: boolean;
  provider: string;
  latencyMs: number;
}

export interface TtsProvider {
  synthesize(
    text: string,
    language: Language,
    options?: { speaker?: string; pace?: number }
  ): Promise<TtsResult>;
}

export class BrowserTtsProvider implements TtsProvider {
  async synthesize(_text: string, _language: Language): Promise<TtsResult> {
    return {
      audioBase64: '',
      format: 'mp3',
      cached: false,
      provider: 'browser',
      latencyMs: 0
    };
  }
}

const VALID_BULBUL_V3_SPEAKERS = new Set([
  'aditya', 'ritu', 'ashutosh', 'priya', 'neha', 'rahul', 'pooja', 'rohan',
  'simran', 'kavya', 'amit', 'dev', 'ishita', 'shreya', 'ratan', 'varun',
  'manan', 'sumit', 'roopa', 'kabir', 'aayan', 'shubh', 'advait', 'anand',
  'tanya', 'tarun', 'sunny', 'mani', 'gokul', 'vijay', 'shruti', 'suhani',
  'mohit', 'kavitha', 'rehan', 'soham', 'rupali'
]);

const BULBUL_V4_PERSONAS: Record<Language, string> = {
  hi: 'simran_hi_conversation',
  bn: 'roopa_bn_conversational',
  ta: 'gokul_ta_narration',
  te: 'chaitanya_te_narration',
  en: 'simran_en_conversation'
};

export interface VoiceMetadata {
  id: string;
  name: string;
  gender: 'female' | 'male';
  style: string;
  model: string;
  languages: string[];
  recommended?: boolean;
}

export const SARVAM_VOICES: VoiceMetadata[] = [
  { id: 'priya', name: 'Priya', gender: 'female', style: 'Warm & Natural (Default)', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'], recommended: true },
  { id: 'shubh', name: 'Shubh', gender: 'male', style: 'Warm & Conversational', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'], recommended: true },
  { id: 'simran', name: 'Simran', gender: 'female', style: 'Friendly & Clear', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'aditya', name: 'Aditya', gender: 'male', style: 'Clear & Professional', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'roopa', name: 'Roopa', gender: 'female', style: 'Expressive & Melodic', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'rahul', name: 'Rahul', gender: 'male', style: 'Friendly & Casual', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'kavya', name: 'Kavya', gender: 'female', style: 'Youthful & Bright', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'rohan', name: 'Rohan', gender: 'male', style: 'Confident & Articulate', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'pooja', name: 'Pooja', gender: 'female', style: 'Calm & Professional', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'amit', name: 'Amit', gender: 'male', style: 'Deep & Reassuring', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'shreya', name: 'Shreya', gender: 'female', style: 'Dynamic & Clear', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'dev', name: 'Dev', gender: 'male', style: 'Energetic & Modern', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'ritu', name: 'Ritu', gender: 'female', style: 'Articulate & Conversational', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'kabir', name: 'Kabir', gender: 'male', style: 'Calm & Grounded', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'neha', name: 'Neha', gender: 'female', style: 'Gentle & Pleasant', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] },
  { id: 'sumit', name: 'Sumit', gender: 'male', style: 'Natural & Expressive', model: 'bulbul:v3', languages: ['en-IN', 'hi-IN', 'bn-IN', 'ta-IN', 'te-IN'] }
];

export const sarvamLanguageCode = (language: Language): string => ({ en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN' })[language];

export class SarvamTtsProvider implements TtsProvider {
  private apiKey: string;
  private model: string;
  private defaultSpeaker: string;
  private defaultPace: number;
  private memoryCache = new Map<string, string>();
  private cacheDir: string;

  constructor(
    apiKey = process.env.SARVAM_API_KEY,
    model = process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    defaultSpeaker = process.env.SARVAM_TTS_SPEAKER || 'priya',
    defaultPace = 1.0
  ) {
    this.apiKey = apiKey || '';
    this.model = model;
    this.defaultSpeaker = defaultSpeaker;
    this.defaultPace = defaultPace;
    this.cacheDir = path.resolve('audio-cache');

    try {
      if (!fs.existsSync(this.cacheDir)) {
        fs.mkdirSync(this.cacheDir, { recursive: true });
      }
    } catch {
      // Ignore if cannot create
    }
  }

  getModel(): string {
    return this.model;
  }

  getDefaultSpeaker(): string {
    return this.defaultSpeaker;
  }

  getDefaultPace(): number {
    return this.defaultPace;
  }

  getSpeaker(language: Language, requestedSpeaker?: string): string {
    if (requestedSpeaker && requestedSpeaker !== 'priya' && requestedSpeaker !== 'meera') {
      const s = requestedSpeaker.toLowerCase().trim();
      if (VALID_BULBUL_V3_SPEAKERS.has(s)) return s;
    }
    if (this.model === 'bulbul:v4-flash') {
      return BULBUL_V4_PERSONAS[language] || 'simran_en_conversation';
    }
    const s = (requestedSpeaker || this.defaultSpeaker).toLowerCase().trim();
    if (s === 'meera') return 'priya';
    return VALID_BULBUL_V3_SPEAKERS.has(s) ? s : 'priya';
  }

  getCacheKey(text: string, language: Language, speaker: string, pace: number): string {
    const raw = `${this.model}:${speaker}:${pace}:${language}:${text.trim()}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  getCachePath(text: string, language: Language, speaker: string, pace: number): string {
    const cacheKey = this.getCacheKey(text, language, speaker, pace);
    return path.join(this.cacheDir, `${cacheKey}.mp3`);
  }

  getCachedBuffer(text: string, language: Language, speaker: string, pace: number): Buffer | null {
    const diskPath = this.getCachePath(text, language, speaker, pace);
    const isStub = (buf: Buffer) => buf.length <= 60 && buf.toString('ascii').includes('VoiceYatra-Cached-Audio-Stub');

    if (fs.existsSync(diskPath)) {
      try {
        const b = fs.readFileSync(diskPath);
        if (!isStub(b)) return b;
      } catch {}
    } else if (speaker === 'priya' || speaker.includes('simran') || speaker.includes('roopa')) {
      for (const legacyPace of [pace, 0.95, 1.0]) {
        const legacyKey = this.getCacheKey(text, language, 'meera', legacyPace);
        const legacyPath = path.join(this.cacheDir, `${legacyKey}.mp3`);
        if (fs.existsSync(legacyPath)) {
          try {
            const b = fs.readFileSync(legacyPath);
            if (!isStub(b)) return b;
          } catch {}
        }
      }
    }
    return null;
  }

  async fetchStream(
    text: string,
    language: Language,
    options?: { speaker?: string; pace?: number }
  ): Promise<Response> {
    if (!this.apiKey) {
      throw new Error('SARVAM_API_KEY is not configured');
    }

    const speaker = this.getSpeaker(language, options?.speaker || this.defaultSpeaker);
    const rawPace = options?.pace ?? this.defaultPace;
    const pace = Math.max(0.5, Math.min(2.0, Number(rawPace) || 1.0));

    const bcpCode = sarvamLanguageCode(language);

    const payload = {
      text: text.slice(0, 3500),
      language_code: bcpCode,
      model: this.model,
      speaker,
      pace,
      speech_sample_rate: 22050,
      output_audio_codec: 'mp3',
      output_audio_bitrate: '128k'
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      const timeoutMs = attempt === 0 ? 12000 : 18000;
      const abort = new AbortController();
      const timeout = setTimeout(() => abort.abort(), timeoutMs);
      try {
        const response = await fetch('https://api.sarvam.ai/text-to-speech/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': this.apiKey
          },
          body: JSON.stringify(payload),
          signal: abort.signal
        });
        clearTimeout(timeout);
        if (response.ok || attempt === 1 || (response.status < 500 && response.status !== 429)) return response;
        safeLog.warn('TTS_STREAM_RETRY', {
          provider: 'sarvam', model: this.model, speaker, language,
          languageCode: bcpCode, pace, attempt: attempt + 1, timeoutMs: 18000,
          fallbackReason: `Sarvam HTTP ${response.status}`
        });
        await response.arrayBuffer().catch(() => undefined);
      } catch (err) {
        clearTimeout(timeout);
        if (attempt === 1) throw err;
        safeLog.warn('TTS_STREAM_RETRY', {
          provider: 'sarvam', model: this.model, speaker, language,
          languageCode: bcpCode, pace, attempt: attempt + 1, timeoutMs: 18000,
          fallbackReason: err instanceof Error ? err.message : 'request failed'
        });
      }
    }
    throw new Error('Sarvam TTS stream failed after retry');
  }

  async synthesize(
    text: string,
    language: Language,
    options?: { speaker?: string; pace?: number }
  ): Promise<TtsResult> {
    const start = Date.now();
    const speaker = this.getSpeaker(language, options?.speaker || this.defaultSpeaker);
    const rawPace = options?.pace ?? this.defaultPace;
    const pace = Math.max(0.5, Math.min(2.0, Number(rawPace) || 1.0));
    const cacheKey = this.getCacheKey(text, language, speaker, pace);

    // 1. Check in-memory cache
    if (this.memoryCache.has(cacheKey)) {
      return {
        audioBase64: this.memoryCache.get(cacheKey)!,
        format: 'mp3',
        cached: true,
        provider: 'sarvam',
        latencyMs: Date.now() - start
      };
    }

    // 2. Check disk cache
    const fileBuf = this.getCachedBuffer(text, language, speaker, pace);
    if (fileBuf) {
      const b64 = fileBuf.toString('base64');
      this.memoryCache.set(cacheKey, b64);
      return {
        audioBase64: b64,
        format: 'mp3',
        cached: true,
        provider: 'sarvam',
        latencyMs: Date.now() - start
      };
    }

    if (!this.apiKey) {
      throw new Error('SARVAM_API_KEY is not configured');
    }

    let attempt = 0;
    while (attempt < 2) {
      attempt++;
      try {
        const streamRes = await this.fetchStream(text, language, options);
        const latencyMs = Date.now() - start;

        if (streamRes.status === 429 && attempt === 1) {
          safeLog.warn('TTS_RATE_LIMIT', { provider: 'sarvam', status: 429 });
          await new Promise(r => setTimeout(r, 1000));
          continue;
        }

        if (!streamRes.ok) {
          const errText = await streamRes.text();
          safeLog.error('TTS_STREAM_ERROR', {
            provider: 'sarvam',
            status: streamRes.status,
            latencyMs,
            error: errText
          });
          throw new Error(`Sarvam TTS stream failed with status ${streamRes.status}`);
        }

        const arrayBuffer = await streamRes.arrayBuffer();
        const buf = Buffer.from(arrayBuffer);
        const audioBase64 = buf.toString('base64');

        if (!audioBase64) {
          throw new Error('Sarvam TTS returned empty audio stream');
        }

        this.memoryCache.set(cacheKey, audioBase64);
        const diskPath = this.getCachePath(text, language, speaker, pace);
        try {
          fs.writeFileSync(diskPath, buf);
        } catch {}

        safeLog.info('TTS_STREAM_SUCCESS', {
          provider: 'sarvam',
          status: 200,
          latencyMs,
          cached: false,
          bytes: buf.length
        });

        return {
          audioBase64,
          format: 'mp3',
          cached: false,
          provider: 'sarvam',
          latencyMs
        };
      } catch (err: any) {
        if (attempt >= 2) throw err;
      }
    }

    throw new Error('Sarvam TTS failed after retries');
  }
}
