import { vocabulary } from '../mockData.js';
import type { Language } from '../prompts.js';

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
  'te-IN': 'te',
  'en-IN': 'en',
  hi: 'hi',
  bn: 'bn',
  ta: 'ta',
  te: 'te',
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
      const audioBlob = new Blob([new Uint8Array(file.buffer)], {
        type: file.mimetype || 'audio/webm'
      });
      formData.append('file', audioBlob, file.originalname || 'voice.webm');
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
        console.error(
          JSON.stringify({
            tag: 'STT_ERROR',
            provider: 'sarvam',
            status: response.status,
            latencyMs,
            error: errorText
          })
        );
        throw new Error(`Sarvam STT failed with status ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as {
        transcript?: string;
        language_code?: string;
      };

      const rawLang = data.language_code || bcpCode;
      const detectedLang: Language = langMap[rawLang] || 'en';

      console.log(
        JSON.stringify({
          tag: 'STT_SUCCESS',
          provider: 'sarvam',
          status: 200,
          latencyMs,
          language: detectedLang,
          transcriptLength: data.transcript?.length || 0
        })
      );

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

export class WhisperSttProvider implements SttProvider {
  async transcribe(file: Express.Multer.File) {
    const start = Date.now();
    if (!process.env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY is not configured');
    }
    const { default: OpenAI } = await import('openai');
    const client = new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: 'https://api.groq.com/openai/v1' });
    const result = (await client.audio.transcriptions.create({
      file: new File([new Uint8Array(file.buffer)], file.originalname || 'voice.webm', { type: file.mimetype }),
      model: process.env.GROQ_STT_MODEL || 'whisper-large-v3',
      prompt: vocabulary,
      response_format: 'verbose_json'
    })) as any;

    const latencyMs = Date.now() - start;
    const rawLang = result.language || 'en';
    const detected: Language = rawLang.startsWith('hi')
      ? 'hi'
      : rawLang.startsWith('bn')
      ? 'bn'
      : rawLang.startsWith('ta')
      ? 'ta'
      : 'en';

    console.log(
      JSON.stringify({
        tag: 'STT_SUCCESS',
        provider: 'groq-whisper',
        status: 200,
        latencyMs,
        language: detected
      })
    );

    return {
      text: result.text,
      language: detected,
      provider: 'groq-whisper',
      latencyMs
    };
  }
}
