import type { Language } from '../prompts.js';

export const VALID_LANGUAGES = new Set<Language>(['en', 'hi', 'bn', 'ta', 'te']);

export class ValidationError extends Error {
  statusCode = 400;
  code = 'VALIDATION_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function requireNonEmptyString(val: unknown, field: string, maxLen = 2000): string {
  if (typeof val !== 'string') {
    throw new ValidationError(`${field} must be a non-empty string`);
  }
  const trimmed = val.trim();
  if (!trimmed) {
    throw new ValidationError(`${field} is required`);
  }
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${field} exceeds maximum length of ${maxLen}`);
  }
  return trimmed;
}

export function requireLanguage(val: unknown, fallback: Language = 'en'): Language {
  if (val === undefined || val === null || val === '') {
    return fallback;
  }
  if (typeof val !== 'string') {
    throw new ValidationError('language must be a valid language code (en, hi, bn, ta, te)');
  }
  const normalized = val.trim().toLowerCase() as Language;
  if (!VALID_LANGUAGES.has(normalized)) {
    throw new ValidationError('language must be one of: en, hi, bn, ta, te');
  }
  return normalized;
}

export function parseBoundedNumber(
  val: unknown,
  field: string,
  min: number,
  max: number,
  fallback: number
): number {
  if (val === undefined || val === null || val === '') {
    return fallback;
  }
  if (typeof val !== 'number' && (typeof val !== 'string' || val.trim() === '')) {
    throw new ValidationError(`${field} must be a finite number`);
  }
  const num = typeof val === 'number' ? val : Number(val.trim());
  if (!Number.isFinite(num)) {
    throw new ValidationError(`${field} must be a finite number`);
  }
  if (num < min || num > max) {
    throw new ValidationError(`${field} must be between ${min} and ${max}`);
  }
  return num;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function requireEmail(val: unknown): string {
  const email = requireNonEmptyString(val, 'email', 254).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    throw new ValidationError('Valid email address is required');
  }
  return email;
}

export function requirePassword(val: unknown): string {
  if (typeof val !== 'string') {
    throw new ValidationError('password must be a string');
  }
  if (val.length < 8 || val.length > 128) {
    throw new ValidationError('password must be between 8 and 128 characters');
  }
  return val;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export function requireSafeId(val: unknown, field = 'id'): string {
  if (typeof val !== 'string' || !SAFE_ID_RE.test(val.trim())) {
    throw new ValidationError(`${field} contains invalid characters`);
  }
  return val.trim();
}

const FORBIDDEN_FINANCIAL_KEYS = new Set([
  'pin',
  'upipin',
  'mpin',
  'atmpin',
  'otp',
  'cvv',
  'cvc',
  'cvv2',
  'password',
  'bankingpassword',
  'netbankingpassword',
  'cardnumber',
  'fullpan'
]);

export function assertNoForbiddenFinancialFields(
  payload: unknown,
  depth = 0,
  seen = new WeakSet<object>()
): void {
  if (!payload || typeof payload !== 'object' || depth > 8) return;
  if (seen.has(payload)) return;
  seen.add(payload);

  if (Array.isArray(payload)) {
    for (const item of payload) {
      assertNoForbiddenFinancialFields(item, depth + 1, seen);
    }
    return;
  }

  for (const [key, val] of Object.entries(payload as Record<string, unknown>)) {
    const normalized = key.toLowerCase().replace(/[_-]/g, '');
    if (FORBIDDEN_FINANCIAL_KEYS.has(normalized)) {
      throw new ValidationError(`Forbidden financial credential field: ${key}`);
    }
    assertNoForbiddenFinancialFields(val, depth + 1, seen);
  }
}
