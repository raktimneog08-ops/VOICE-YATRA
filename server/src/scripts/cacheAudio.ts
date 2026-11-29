import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { saySpoken, spokenPromptKeys, spokenVariantCount, type Language } from '../prompts.js';
import { SarvamTtsProvider } from '../adapters/TtsProvider.js';
import { isUsableCachedAudio, syncServerAudioToClient } from './cacheAudioHelpers.js';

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
  const pace = Number(process.env.SARVAM_TTS_PACE || '1.0');
  const tts = new SarvamTtsProvider(apiKey, model, speaker, pace);

  if (!apiKey) {
    console.log('[INFO] No SARVAM_API_KEY found. Generating audio cache manifest and offline stubs.');
  } else {
    console.log('[INFO] Connecting to Sarvam AI TTS (Bulbul) with speaker:', speaker);
  }

  const manifest: Record<string, { lang: string; languageCode: string; key: string; variant: number; text: string; hash: string; model: string; speaker: string; pace: number }> = {};
  let generated = 0;
  let cached = 0;

  for (const lang of languages) {
    const keys = spokenPromptKeys(lang);
    for (const key of keys) {
      const count = spokenVariantCount(lang, key);
      const activeSpeaker = tts.getSpeaker(lang, speaker);
      for (let variant = 0; variant < count; variant++) {
        const text = saySpoken(lang, key, sampleValues, variant);
        const hash = getCacheKey(model, activeSpeaker, pace, lang, text);
        const filename = `${hash}.mp3`;
        const serverFile = path.join(cacheDir, filename);
        const clientFile = path.join(clientPublicCacheDir, filename);

        const languageCode = lang === 'hi' ? 'hi-IN' : lang === 'bn' ? 'bn-IN' : lang === 'ta' ? 'ta-IN' : 'en-IN';
        manifest[`${lang}:${key}:${variant}`] = { lang, languageCode, key, variant, text, hash, model, speaker: activeSpeaker, pace };

        if (fs.existsSync(serverFile)) {
          const audio = fs.readFileSync(serverFile);
          if (isUsableCachedAudio(audio)) {
            if (!syncServerAudioToClient(serverFile, clientFile)) console.warn(`[WARN] Could not sync ${lang}:${key}:${variant} to client cache`);
            cached++;
            continue;
          }
          fs.unlinkSync(serverFile);
          if (fs.existsSync(clientFile)) fs.unlinkSync(clientFile);
        }

        if (apiKey) {
          try {
            const res = await fetch('https://api.sarvam.ai/text-to-speech', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': apiKey
              },
              body: JSON.stringify({
                text: text.slice(0, 2400),
                language_code: languageCode,
                model,
                speaker: activeSpeaker,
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
                console.log(`[GENERATED] ${lang} -> ${key} variant ${variant} (${buf.length} bytes)`);
              }
            } else {
              console.warn(`[WARN] Failed to synthesize ${lang}:${key}:${variant} (HTTP ${res.status})`);
            }
          } catch (err: any) {
            console.warn(`[WARN] Network error synthesizing ${lang}:${key}:${variant}: ${err.message}`);
          }
        } else console.log(`[OFFLINE] ${lang}:${key}:${variant} manifest entry recorded; browser speech will be used`);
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
