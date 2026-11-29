import type { Language } from './prompts.js';

export type ControllerPhrase = { language: Language; text: string };
export type PhraseResult = { text: string; source: 'gemini' | 'fallback'; fallbackReason: string | null };

export function validateControllerPhrase(
  candidate: ControllerPhrase,
  language: Language,
  requiredFacts: string[],
  fallbackText: string
): boolean {
  const text = candidate.text.trim();
  if (!text || candidate.language !== language) return false;
  if (text.split(/\s+/u).filter(Boolean).length > 25) return false;
  if ((text.match(/\?/gu) ?? []).length > 1) return false;
  if (/^\s*(?:[-*•]|\d+[.)])\s/mu.test(text)) return false;
  const normalized = text.toLocaleLowerCase(language === 'hi' ? 'hi-IN' : language === 'bn' ? 'bn-IN' : language === 'ta' ? 'ta-IN' : 'en-IN');
  const locale = language === 'hi' ? 'hi-IN' : language === 'bn' ? 'bn-IN' : language === 'ta' ? 'ta-IN' : 'en-IN';
  if (!requiredFacts.every(fact => !fact.trim() || normalized.includes(fact.toLocaleLowerCase(locale)))) return false;
  // Restrict the phrase to facts and connective vocabulary already present in
  // the controller's fallback sentence. This blocks new names, times and fares.
  const approvedVocabulary = new Set(`${fallbackText} ${requiredFacts.join(' ')}`
    .toLocaleLowerCase(locale).match(/[\p{L}\p{N}]+/gu) ?? []);
  const candidateVocabulary = text.toLocaleLowerCase(locale).match(/[\p{L}\p{N}]+/gu) ?? [];
  return candidateVocabulary.every(word => approvedVocabulary.has(word));
}

export async function phraseControllerAct(
  language: Language,
  requiredFacts: string[],
  fallbackText: string,
  generate: () => Promise<ControllerPhrase>,
  timeoutMs = 1500
): Promise<PhraseResult> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error('phrase timeout')), timeoutMs);
    });
    const candidate = await Promise.race([generate(), timeoutPromise]);
    if (!validateControllerPhrase(candidate, language, requiredFacts, fallbackText)) {
      return { text: fallbackText, source: 'fallback', fallbackReason: 'invalid language, facts, or reply constraints' };
    }
    return { text: candidate.text.trim(), source: 'gemini', fallbackReason: null };
  } catch (error) {
    return { text: fallbackText, source: 'fallback', fallbackReason: error instanceof Error ? error.message : 'phrase generation failed' };
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
