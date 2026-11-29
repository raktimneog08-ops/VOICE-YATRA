import type { Language } from './types';

export type LanguageConfig = {
  code: Language;
  displayName: string;
  nativeName: string;
  sttCode: string;
  ttsCode: string;
  speaker: string;
  fontFamily: string;
  enabled: boolean;
};

export const languageConfig: Record<Language, LanguageConfig> = {
  en: { code: 'en', displayName: 'English', nativeName: 'English', sttCode: 'en-IN', ttsCode: 'en-IN', speaker: 'priya', fontFamily: 'Noto Sans', enabled: true },
  hi: { code: 'hi', displayName: 'Hindi', nativeName: 'हिन्दी', sttCode: 'hi-IN', ttsCode: 'hi-IN', speaker: 'priya', fontFamily: 'Noto Sans Devanagari', enabled: true },
  bn: { code: 'bn', displayName: 'Bengali', nativeName: 'বাংলা', sttCode: 'bn-IN', ttsCode: 'bn-IN', speaker: 'priya', fontFamily: 'Noto Sans Bengali', enabled: true },
  ta: { code: 'ta', displayName: 'Tamil', nativeName: 'தமிழ்', sttCode: 'ta-IN', ttsCode: 'ta-IN', speaker: 'priya', fontFamily: 'Noto Sans Tamil', enabled: true },
  te: { code: 'te', displayName: 'Telugu', nativeName: 'తెలుగు', sttCode: 'te-IN', ttsCode: 'te-IN', speaker: 'priya', fontFamily: 'Noto Sans Telugu', enabled: false }
};

export const enabledLanguageCodes: Language[] = (Object.values(languageConfig)
  .filter((entry) => entry.enabled)
  .map((entry) => entry.code));
