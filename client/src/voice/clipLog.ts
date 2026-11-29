import type { Language } from '../types';

export type VoiceClipLog = {
  provider: 'sarvam' | 'browser';
  speaker: string;
  model: string;
  language: Language;
  languageCode?: string;
  pace?: number;
  cached: boolean;
  fallbackReason: string | null;
  durationMs: number;
};

export function logVoiceClip(entry: VoiceClipLog): VoiceClipLog {
  const row = { at: new Date().toISOString(), ...entry };
  console.info('[VOICE_CLIP]', JSON.stringify(row));
  return row;
}
