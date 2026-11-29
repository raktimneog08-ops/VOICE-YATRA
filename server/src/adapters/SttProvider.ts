import type { Language } from '../prompts.js';
import { safeLog } from '../utils/redact.js';

export interface SttProvider {
  transcribe(
    file: Express.Multer.File,
    sessionLanguage?: string
  ): Promise<{ text: string; language: Language; provider: string; latencyMs: number }>;
}

const langMap: Record<string, Language> = {
  'hi-IN': 'hi',
  'bn-IN': 'bn',
  'ta-IN': 'ta',
  'en-IN': 'en',
  hi: 'hi',
  bn: 'bn',
  ta: 'ta',
  en: 'en'
};

export class SarvamSttProvider implements SttProvider {
  private apiKey: string;
  private model: string;

  constructor(apiKey = process.env.SARVAM_API_KEY, model = process.env.SARVAM_STT_MODEL || 'saaras:v4') {
    this.apiKey = apiKey || '';
    this.model = model;
  }

  async transcribe(file: Express.Multer.File, sessionLanguage?: string) {
    if (!this.apiKey) {
      throw new Error('SARVAM_API_KEY is not configured');
    }

    const start = Date.now();
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 15000);

    try {
      const formData = new FormData();
      const baseMime = (file.mimetype || 'audio/webm').split(';')[0].trim().toLowerCase() || 'audio/webm';
      const ext = baseMime.includes('ogg') ? 'ogg' : baseMime.includes('mp4') ? 'mp4' : baseMime.includes('wav') ? 'wav' : 'webm';
      const audioBlob = new Blob([new Uint8Array(file.buffer)], {
        type: baseMime
      });
      formData.append('file', audioBlob, file.originalname || `voice.${ext}`);
      formData.append('model', this.model);
      formData.append('mode', 'transcribe');

      // Use specific BCP-47 code if known session language, otherwise "unknown" for auto-detection
      const bcpCode =
        sessionLanguage && sessionLanguage !== 'unknown'
          ? sessionLanguage === 'hi'
            ? 'hi-IN'
            : sessionLanguage === 'bn'
            ? 'bn-IN'
            : sessionLanguage === 'ta'
            ? 'ta-IN'
            : sessionLanguage === 'te'
            ? 'te-IN'
            : 'en-IN'
          : 'unknown';

      formData.append('language_code', bcpCode);

      // Keyterms biasing for railway travel vocabulary
      const keyterms = [
        'Howrah',
        'Haora',
        'Kolkata',
        'New Delhi',
        'Rajdhani',
        'Poorva',
        'Duronto',
        'PNR',
        '3AC',
        'SL',
        '2AC',
        'VoiceYatra'
      ];
      formData.append('keyterms', JSON.stringify(keyterms));

      const response = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        headers: {
          'api-subscription-key': this.apiKey
        },
        body: formData,
        signal: abort.signal
      });

      const latencyMs = Date.now() - start;

      if (!response.ok) {
        const errorText = await response.text();
        safeLog.error('STT_ERROR', {
          provider: 'sarvam',
          status: response.status,
          latencyMs,
          error: errorText
        });
        throw new Error(`Sarvam STT failed with status ${response.status}`);
      }

      const data = (await response.json()) as {
        transcript?: string;
        language_code?: string;
      };

      const rawLang = data.language_code || bcpCode;
      const detectedLang: Language = langMap[rawLang] || 'en';

      safeLog.info('STT_SUCCESS', {
        provider: 'sarvam',
        status: 200,
        latencyMs,
        language: detectedLang,
        transcriptLength: data.transcript?.length || 0
      });

      return {
        text: data.transcript || '',
        language: detectedLang,
        provider: 'sarvam',
        latencyMs
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
