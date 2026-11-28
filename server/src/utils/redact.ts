const SENSITIVE_KEY_RE =
  /^(password|passwordHash|password_hash|pass|pin|upiPin|mpin|otp|cvv|cvc|cardNumber|token|tokenHash|token_hash|sessionToken|accessToken|refreshToken|authSecret|secret|apiKey|authorization|cookie|set-cookie|aadhaar|pan|phone|mobile|email|passengerName|passenger_name|fullName|full_name|firstName|first_name|lastName|last_name|givenName|familyName|contactName|contact_name|name|dob|address)$/i;

const NAME_KEY_RE =
  /^(passengerName|passenger_name|fullName|full_name|firstName|first_name|lastName|last_name|givenName|familyName|contactName|contact_name|name)$/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectKnownNames(value: unknown, names: Set<string>, depth = 0, seen = new WeakSet<object>()): void {
  if (!value || typeof value !== 'object' || depth > 8) return;
  if (value instanceof Error || value instanceof Date || value instanceof RegExp || Buffer.isBuffer(value)) return;
  if (seen.has(value)) return;
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      collectKnownNames(item, names, depth + 1, seen);
    }
    return;
  }

  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (NAME_KEY_RE.test(key) && typeof v === 'string' && v.trim().length >= 2) {
      names.add(v.trim());
    }
    if (v && typeof v === 'object') {
      collectKnownNames(v, names, depth + 1, seen);
    }
  }
}

export function redactString(input: string, knownNames: string[] = []): string {
  if (!input) return input;
  let out = input;

  const uniqueNames = Array.from(
    new Set(
      knownNames
        .map(n => (typeof n === 'string' ? n.trim() : ''))
        .filter(n => n.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  for (const name of uniqueNames) {
    const isShortAscii = /^[A-Za-z0-9]{2}$/.test(name);
    const pattern = isShortAscii ? `\\b${escapeRegex(name)}\\b` : escapeRegex(name);
    out = out.replace(new RegExp(pattern, 'gi'), '[REDACTED_NAME]');
  }

  // Authorization Bearer tokens & JWTs
  out = out.replace(/Authorization\s*:\s*Bearer\s+[^\s"']+/gi, 'Authorization: Bearer [REDACTED_TOKEN]');
  out = out.replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_TOKEN]');
  out = out.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_TOKEN]');

  // Session cookies
  out = out.replace(/\b(?:vy_session|connect\.sid|session)=[^;\s"']+/gi, '[REDACTED_COOKIE]');
  out = out.replace(/\b(Cookie|Set-Cookie)\s*:\s*[^\r\n]+/gi, '$1: [REDACTED_COOKIE]');

  // API keys & secret headers
  out = out.replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_SECRET]');
  out = out.replace(/\bgsk_[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_SECRET]');
  out = out.replace(/\bsk-[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_SECRET]');
  out = out.replace(
    /((?:api-subscription-key|x-goog-api-key|api_key|apiKey|auth_secret|authSecret)["':=\s]+)[^\s,"'}\]]+/gi,
    '$1[REDACTED_SECRET]'
  );

  // Email addresses
  out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');

  // Indian PAN (ABCDE1234F)
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]');

  // Card-like 13-19 digit sequences (before phone & 12-digit Aadhaar)
  out = out.replace(/(?<!\d)(?:\d[ \t-]?){12,18}\d(?!\d)/g, '[REDACTED_CARD]');

  // Prefixed Indian phone numbers (+91 / leading 0) BEFORE 12-digit Aadhaar
  out = out.replace(/(?<![\dA-Za-z])(?:\+91[ \t-]?|0)[6-9](?:[ \t-]?\d){9}(?!\d)/g, '[REDACTED_PHONE]');

  // Aadhaar-like 12 digit sequences
  out = out.replace(/(?<!\d)\d{4}[ \t-]?\d{4}[ \t-]?\d{4}(?!\d)/g, '[REDACTED_AADHAAR]');

  // Unprefixed 10-digit Indian phone numbers (starting 6-9, including spaced variants) BEFORE 10-digit PNR
  out = out.replace(/(?<!\d)[6-9](?:[ \t-]?\d){9}(?!\d)/g, '[REDACTED_PHONE]');

  // 10-digit PNR / reference numbers
  out = out.replace(/(?<!\d)\d{10}(?!\d)/g, '[REDACTED_REF]');

  return out;
}

export function redactValue(
  value: unknown,
  knownNames: string[] = [],
  depth = 0,
  seen = new WeakSet<object>()
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value, knownNames);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();

  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message, knownNames)
    };
  }

  if (typeof value !== 'object') return '[REDACTED]';
  if (depth >= 8) return '[MAX_DEPTH]';
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);

  const nameSet = new Set<string>(knownNames);
  if (depth === 0) {
    collectKnownNames(value, nameSet);
  }
  const mergedNames = Array.from(nameSet);

  if (Array.isArray(value)) {
    return value.map(item => redactValue(item, mergedNames, depth + 1, seen));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(key)) {
      out[key] = '[REDACTED]';
    } else {
      out[key] = redactValue(val, mergedNames, depth + 1, seen);
    }
  }
  return out;
}

function emitLog(
  level: 'info' | 'warn' | 'error',
  tag: string,
  payload: Record<string, unknown> = {},
  knownNames: string[] = []
): void {
  const safePayload = redactValue(payload, knownNames) as Record<string, unknown>;
  const entry = JSON.stringify({
    level,
    tag,
    at: new Date().toISOString(),
    ...safePayload
  });
  if (level === 'error') {
    console.error(entry);
  } else if (level === 'warn') {
    console.warn(entry);
  } else {
    console.log(entry);
  }
}

export const safeLog = {
  info(tag: string, payload: Record<string, unknown> = {}, knownNames: string[] = []): void {
    emitLog('info', tag, payload, knownNames);
  },
  warn(tag: string, payload: Record<string, unknown> = {}, knownNames: string[] = []): void {
    emitLog('warn', tag, payload, knownNames);
  },
  error(tag: string, payload: Record<string, unknown> = {}, knownNames: string[] = []): void {
    emitLog('error', tag, payload, knownNames);
  }
};
