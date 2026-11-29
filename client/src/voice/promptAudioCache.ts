import type { Language } from '../types';

export type CachedPromptClip = { lang: Language; hash: string; model: string; speaker: string; pace: number; text: string };
export type PromptAudioManifest = Record<string, CachedPromptClip>;

let manifestPromise: Promise<PromptAudioManifest | undefined> | undefined;
export function loadPromptAudioManifest(): Promise<PromptAudioManifest | undefined> {
  manifestPromise ??= fetch('/audio/cache/manifest.json').then(response => response.ok ? response.json() as Promise<PromptAudioManifest> : undefined).catch(() => undefined);
  return manifestPromise;
}

export function findPromptAudio(manifest: PromptAudioManifest | undefined, text: string, language: Language, profile: { model: string; speaker: string; pace: number }): CachedPromptClip | undefined {
  return Object.values(manifest ?? {}).find(clip => clip.lang === language && clip.text.trim() === text.trim()
    && clip.model === profile.model && clip.speaker === profile.speaker && Math.abs(clip.pace-profile.pace)<0.001);
}

const audioCacheName = 'voiceyatra-audio-v1';
const cacheRequest = (hash: string) => new Request(new URL(`/audio/cache/${hash}.mp3`, window.location.origin));

export async function cachePromptAudio(clip: CachedPromptClip, base64: string): Promise<void> {
  if (!('caches' in window) || !base64) return;
  const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
  const cache = await caches.open(audioCacheName);
  await cache.put(cacheRequest(clip.hash), new Response(new Blob([bytes], { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }));
}

export async function getCachedPromptAudio(clip: CachedPromptClip): Promise<string | undefined> {
  if (!('caches' in window)) return undefined;
  const response = await (await caches.open(audioCacheName)).match(cacheRequest(clip.hash));
  return response ? URL.createObjectURL(await response.blob()) : undefined;
}
