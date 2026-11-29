export type BrowserVoiceDescriptor = Pick<SpeechSynthesisVoice, 'lang'>;

/** Match only the requested locale. A different language voice is a bad fallback. */
export function findBrowserVoice<T extends BrowserVoiceDescriptor>(
  voices: readonly T[],
  locale: string
): T | undefined {
  const target = locale.toLowerCase();
  return voices.find(voice => voice.lang.toLowerCase() === target)
    || voices.find(voice => voice.lang.toLowerCase().startsWith(target.slice(0, 2)));
}
