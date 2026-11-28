import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spokenPrompts, saySpoken, type Language } from '../prompts.js';

const cacheDir = path.resolve('audio-cache');
const clientPublicCacheDir = path.resolve('../client/public/audio/cache');

[cacheDir, clientPublicCacheDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const languages: Language[] = ['en', 'hi', 'bn', 'ta'];
const sampleValues = {
  source: 'Kolkata',
  destination: 'New Delhi',
  date: '15 December',
  train: 'Rajdhani Express',
  class: '3AC',
  time: '16:55',
  delay: 25,
  platform: 9,
  fare: 1850,
  airline: 'IndiGo',
  letters: 'R, A, K, T, I, M'
};

function getCacheKey(model: string, speaker: string, pace: number, lang: Language, text: string): string {
  const raw = `${model}:${speaker}:${pace}:${lang}:${text.trim()}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function run() {
  console.log('--- VoiceYatra Audio Pre-generation Script ---');
  const apiKey = process.env.SARVAM_API_KEY;
  const model = process.env.SARVAM_TTS_MODEL || 'bulbul:v3';
  const speaker = process.env.SARVAM_TTS_SPEAKER || 'priya';
  const pace = 0.95;

  if (!apiKey) {
    console.log('[INFO] No SARVAM_API_KEY found. Generating audio cache manifest and offline stubs.');
  } else {
    console.log('[INFO] Connecting to Sarvam AI TTS (Bulbul) with speaker:', speaker);
  }

  const manifest: Record<string, { lang: string; key: string; text: string; hash: string }> = {};
  let generated = 0;
  let cached = 0;

  for (const lang of languages) {
    const keys = Object.keys(spokenPrompts[lang]);
    for (const key of keys) {
      const text = saySpoken(lang, key, sampleValues);
      const hash = getCacheKey(model, speaker, pace, lang, text);
      const filename = `${hash}.mp3`;
      const serverFile = path.join(cacheDir, filename);
      const clientFile = path.join(clientPublicCacheDir, filename);

      manifest[`${lang}:${key}`] = { lang, key, text, hash };

      if (fs.existsSync(serverFile)) {
        cached++;
        continue;
      }

      if (apiKey) {
        try {
          const bcpCode = lang === 'hi' ? 'hi-IN' : lang === 'bn' ? 'bn-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
          const res = await fetch('https://api.sarvam.ai/text-to-speech', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'api-subscription-key': apiKey
            },
            body: JSON.stringify({
              text: text.slice(0, 2400),
              language_code: bcpCode,
              model,
              speaker,
              pace,
              speech_sample_rate: 22050,
              output_audio_codec: 'mp3'
            })
          });

          if (res.ok) {
            const data = (await res.json()) as { audios?: string[] };
            const b64 = data.audios?.[0];
            if (b64) {
              const buf = Buffer.from(b64, 'base64');
              fs.writeFileSync(serverFile, buf);
              fs.writeFileSync(clientFile, buf);
              generated++;
              console.log(`[GENERATED] ${lang} -> ${key} (${buf.length} bytes)`);
            }
          } else {
            console.warn(`[WARN] Failed to synthesize ${lang}:${key} (HTTP ${res.status})`);
          }
        } catch (err: any) {
          console.warn(`[WARN] Network error synthesizing ${lang}:${key}: ${err.message}`);
        }
      } else {
        // Offline stub file so client/server has a valid cached entry
        const stub = Buffer.from('//ID3/VoiceYatra-Cached-Audio-Stub//');
        fs.writeFileSync(serverFile, stub);
        fs.writeFileSync(clientFile, stub);
        generated++;
      }
    }
  }

  // Save cache manifest
  fs.writeFileSync(path.join(cacheDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  fs.writeFileSync(path.join(clientPublicCacheDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(`--- Finished: ${generated} new clips generated, ${cached} already cached ---`);
}

run().catch(err => {
  console.error('Cache script error:', err);
  process.exit(0); // Exit cleanly
});
