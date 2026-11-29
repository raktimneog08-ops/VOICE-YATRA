import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import {
  initDatabase,
  getDb,
  closeDb,
  createUser,
  getBookingSessionById,
  upsertBookingSession,
  getVoiceSettings,
  upsertVoiceSettings,
  createAlert,
  listUserAlerts
} from '../server/src/db/index.js';
import { hashPassword, verifyPassword } from '../server/src/auth/password.js';
import { newSession } from '../server/src/stateMachine.js';
import { redactString, redactValue } from '../server/src/utils/redact.js';
import { assertNoForbiddenFinancialFields, ValidationError } from '../server/src/utils/validate.js';
import { app } from '../server/src/index.js';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'voiceyatra-m1-'));
const tempDbPath = path.join(tempDir, 'voiceyatra-test.db');

let server: http.Server;
let baseUrl = '';

before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_PATH = tempDbPath;
  process.env.AUTH_SECRET = 'test-auth-secret-at-least-32-characters-long';
  delete process.env.SARVAM_API_KEY;

  initDatabase(tempDbPath);
  server = http.createServer(app);
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close(err => (err ? reject(err) : resolve()));
  });
  closeDb();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function api(
  route: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
    rawBody?: string;
  } = {}
) {
  const headers: Record<string, string> = { ...(options.headers || {}) };
  let body: string | undefined = options.rawBody;
  if (options.body !== undefined) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    body = JSON.stringify(options.body);
  }
  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method || 'GET',
    headers,
    body
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { res, text, json };
}

test('M1-DB-1: All 10 SQLite tables, WAL mode, and foreign keys are initialized', () => {
  const db = getDb();
  const tables = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`)
    .all()
    .map((r: any) => String(r.name));

  for (const expected of [
    'alerts',
    'auth_sessions',
    'booking_sessions',
    'bookings',
    'passengers',
    'payments',
    'receipts',
    'schema_migrations',
    'travel_schedules',
    'users',
    'voice_settings'
  ]) {
    assert.ok(tables.includes(expected), `Missing SQLite table: ${expected}`);
  }

  const fk = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
  assert.equal(fk.foreign_keys, 1);

  const journal = db.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
  assert.equal(journal.journal_mode.toLowerCase(), 'wal');
});

test('M1-DB-2: Full Session, BookingStateStore, voice_settings, and alerts persist across DB close/reopen', async () => {
  const userId = 'db-persist-user-1';
  const pwHash = await hashPassword('StrongPass!123');
  createUser({
    id: userId,
    email: 'persist@example.com',
    passwordHash: pwHash,
    name: 'Persist User',
    preferredLanguage: 'hi'
  });

  const session = newSession('hi');
  session.bookingState.bookingType = 'train';
  session.bookingState.origin = 'KOAA';
  session.bookingState.destination = 'NDLS';
  session.bookingState.travelDate = '2026-12-20';
  session.bookingState.passengerCount = 2;
  session.bookingState.passengers = [{ name: 'Asha Sen', age: 29, gender: 'female' }];
  session.bookingState.selectedOption = { name: 'Rajdhani Express', number: '12301', fare: 2450 };
  session.bookingState.availableOptions = [session.bookingState.selectedOption];
  session.bookingState.fare = 4900;
  session.bookingState.paymentStatus = 'pending';
  session.bookingState.questionHistory = ['ask_origin', 'ask_destination'];
  session.bookingState.fieldHistory = [{ field: 'origin', value: 'Kolkata', timestamp: 12345 }];
  session.bookingState.searchResultVersion = 3;

  upsertBookingSession({ id: session.id, userId, session });
  upsertVoiceSettings(userId, { selectedSpeaker: 'shubh', pace: 1.25 });
  createAlert({
    id: 'alert-persist-1',
    userId,
    sessionId: session.id,
    origin: 'Kolkata',
    destination: 'New Delhi',
    travelDate: '2026-12-20',
    opensAt: '2026-10-21'
  });

  // Close and reopen DB
  closeDb();
  initDatabase(tempDbPath);

  const restored = getBookingSessionById(session.id);
  assert.ok(restored);
  assert.equal(restored.userId, userId);
  assert.equal(restored.session.language, 'hi');
  assert.equal(restored.session.bookingState.origin, 'KOAA');
  assert.equal(restored.session.bookingState.getFieldState('destination').value, 'NDLS');
  assert.equal(restored.session.bookingState.passengers.length, 1);
  assert.equal(restored.session.bookingState.passengers[0].name, 'Asha Sen');
  assert.equal(restored.session.bookingState.selectedOption?.name, 'Rajdhani Express');
  assert.equal(restored.session.bookingState.availableOptions.length, 1);
  assert.equal(restored.session.bookingState.fare, 4900);
  assert.equal(restored.session.bookingState.paymentStatus, 'pending');
  assert.deepEqual(restored.session.bookingState.questionHistory, ['ask_origin', 'ask_destination']);
  assert.equal(restored.session.bookingState.fieldHistory.length, 1);
  assert.equal(restored.session.bookingState.searchResultVersion, 3);

  const restoredVoice = getVoiceSettings(userId);
  assert.equal(restoredVoice.selectedSpeaker, 'shubh');
  assert.equal(restoredVoice.pace, 1.25);

  const alerts = listUserAlerts(userId);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].id, 'alert-persist-1');
});

test('M1-AUTH-1: scrypt password hashing and timing-safe verification', async () => {
  const h1 = await hashPassword('MySecretPass#99');
  const h2 = await hashPassword('MySecretPass#99');
  assert.ok(h1.startsWith('scrypt$16384$8$1$'));
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword('MySecretPass#99', h1), true);
  assert.equal(await verifyPassword('WrongPass', h1), false);
  assert.equal(await verifyPassword('MySecretPass#99', 'invalid-format'), false);
});

test('M1-AUTH-2: Register, login, cookie + Bearer auth, logout revocation & validation', async () => {
  // Invalid register inputs -> 400
  const badEmail = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'not-an-email', password: 'Password123', name: 'Test' }
  });
  assert.equal(badEmail.res.status, 400);

  const shortPw = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'short@example.com', password: '123', name: 'Test' }
  });
  assert.equal(shortPw.res.status, 400);

  // Valid register -> 201 + HTTP-only cookie + token
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'Alice@Example.com', password: 'Password123!', name: 'Alice', preferredLanguage: 'bn' }
  });
  assert.equal(reg.res.status, 201);
  assert.equal(reg.json.user.email, 'alice@example.com');
  assert.equal(reg.json.user.preferredLanguage, 'bn');
  assert.equal(reg.json.user.passwordHash, undefined);
  assert.ok(typeof reg.json.token === 'string' && reg.json.token.includes('.'));

  const setCookie = reg.res.headers.get('set-cookie') || '';
  assert.match(setCookie, /vy_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookiePair = setCookie.split(';')[0];

  // Raw token must NOT be stored in auth_sessions
  const db = getDb();
  const storedSession = db
    .prepare('SELECT token_hash FROM auth_sessions WHERE user_id = ?')
    .get(reg.json.user.id) as { token_hash: string };
  assert.notEqual(storedSession.token_hash, reg.json.token);

  // Duplicate email -> 409
  const dup = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'Password123!', name: 'Alice2' }
  });
  assert.equal(dup.res.status, 409);

  // /api/auth/me with cookie AND with Bearer
  const meCookie = await api('/api/auth/me', { headers: { Cookie: cookiePair } });
  assert.equal(meCookie.res.status, 200);
  assert.equal(meCookie.json.user.id, reg.json.user.id);

  const meBearer = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${reg.json.token}` }
  });
  assert.equal(meBearer.res.status, 200);
  assert.equal(meBearer.json.user.email, 'alice@example.com');

  // Tampered token -> 401
  const meTampered = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${reg.json.token}tampered` }
  });
  assert.equal(meTampered.res.status, 401);

  // Wrong login -> 401
  const badLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'WrongPassword!' }
  });
  assert.equal(badLogin.res.status, 401);

  // Valid login -> 200
  const goodLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'Password123!' }
  });
  assert.equal(goodLogin.res.status, 200);
  assert.ok(goodLogin.json.token);

  // Logout revokes token
  const logout = await api('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${goodLogin.json.token}` }
  });
  assert.equal(logout.res.status, 200);
  assert.equal(logout.json.ok, true);

  const meAfterLogout = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${goodLogin.json.token}` }
  });
  assert.equal(meAfterLogout.res.status, 401);

  // Leading/trailing spaces in password behave consistently across register and login
  const spacedPw = '  SpacedPass#2026  ';
  const spacedReg = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'spaced@example.com', password: spacedPw, name: 'Spaced User' }
  });
  assert.equal(spacedReg.res.status, 201);

  const spacedLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'spaced@example.com', password: spacedPw }
  });
  assert.equal(spacedLogin.res.status, 200);

  // Concurrent duplicate registration cleanly yields 201 + 409 (never 500)
  const [race1, race2] = await Promise.all([
    api('/api/auth/register', {
      method: 'POST',
      body: { email: 'race@example.com', password: 'Password123!', name: 'Race 1' }
    }),
    api('/api/auth/register', {
      method: 'POST',
      body: { email: 'race@example.com', password: 'Password123!', name: 'Race 2' }
    })
  ]);
  const raceStatuses = [race1.res.status, race2.res.status].sort((a, b) => a - b);
  assert.deepEqual(raceStatuses, [201, 409]);
});

test('M1-OWNERSHIP-1: Protected vs public routes, forged req.body.session ignored, and cross-user 401/403/404 isolation', async () => {
  // Public endpoints accessible without auth
  for (const route of ['/api/health', '/api/config', '/api/voices']) {
    const r = await api(route);
    assert.equal(r.res.status, 200, `Public route ${route} should return 200`);
  }
  const preview = await api('/api/tts/preview?language=en&speaker=priya&pace=1.0');
  assert.notEqual(preview.res.status, 401);

  // Protected endpoints require auth -> 401
  assert.equal((await api('/api/auth/me')).res.status, 401);
  assert.equal((await api('/api/turn', { method: 'POST', body: { text: 'hello' } })).res.status, 401);
  assert.equal((await api('/api/sessions/nonexistent')).res.status, 401);
  assert.equal((await api('/api/sessions/nonexistent', { method: 'DELETE' })).res.status, 401);
  assert.equal((await api('/api/session/nonexistent', { method: 'DELETE' })).res.status, 401);
  assert.equal((await api('/api/settings/voice')).res.status, 401);
  assert.equal((await api('/api/settings/voice', { method: 'POST', body: { speaker: 'shubh' } })).res.status, 401);
  assert.equal((await api('/api/stt', { method: 'POST' })).res.status, 401);
  assert.equal((await api('/api/tts', { method: 'POST', body: { text: 'hi' } })).res.status, 401);
  assert.equal((await api('/api/tts/stream?text=hi')).res.status, 401);

  // Register User A & User B
  const userA = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'usera@example.com', password: 'Password123!', name: 'User A' }
  });
  const userB = await api('/api/auth/register', {
    method: 'POST',
    body: { email: 'userb@example.com', password: 'Password123!', name: 'User B' }
  });
  const tokenA = userA.json.token as string;
  const tokenB = userB.json.token as string;

  // Forged req.body.session is ignored by POST /api/turn
  const forgedTurn = await api('/api/turn', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: {
      text: 'Book a train from Kolkata to Delhi on 15 December',
      session: {
        id: 'forged-id',
        state: 'S7',
        language: 'en',
        trip: { kind: 'train', pnr: '9999999999' },
        failures: {},
        lastReply: ''
      }
    }
  });
  assert.equal(forgedTurn.res.status, 200);
  assert.notEqual(forgedTurn.json.session.id, 'forged-id');
  assert.notEqual(forgedTurn.json.session.state, 'S7');
  assert.equal(forgedTurn.json.session.trip.pnr, undefined);

  const sessionIdA = forgedTurn.json.session.id as string;

  // User A can read own session and continue turn
  const getA = await api(`/api/sessions/${sessionIdA}`, {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  assert.equal(getA.res.status, 200);
  assert.equal(getA.json.id, sessionIdA);

  const turn2A = await api('/api/turn', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { sessionId: sessionIdA, text: 'yes' }
  });
  assert.equal(turn2A.res.status, 200);
  assert.equal(turn2A.json.session.state, 'S5_COUNT');
  assert.equal(turn2A.json.stateVersion, 2);

  // User B gets 403 on User A's session
  const turnBOnA = await api('/api/turn', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenB}` },
    body: { sessionId: sessionIdA, text: 'yes' }
  });
  assert.equal(turnBOnA.res.status, 403);

  assert.equal(
    (await api(`/api/sessions/${sessionIdA}`, { headers: { Authorization: `Bearer ${tokenB}` } })).res.status,
    403
  );
  assert.equal(
    (
      await api(`/api/sessions/${sessionIdA}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenB}` }
      })
    ).res.status,
    403
  );
  assert.equal(
    (
      await api(`/api/session/${sessionIdA}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenB}` }
      })
    ).res.status,
    403
  );

  // Nonexistent session -> 404
  assert.equal(
    (
      await api('/api/sessions/nonexistent-session-id', {
        headers: { Authorization: `Bearer ${tokenA}` }
      })
    ).res.status,
    404
  );

  // User A deletes own session -> 200, then 404
  assert.equal(
    (
      await api(`/api/sessions/${sessionIdA}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` }
      })
    ).res.status,
    200
  );
  assert.equal(
    (await api(`/api/sessions/${sessionIdA}`, { headers: { Authorization: `Bearer ${tokenA}` } })).res.status,
    404
  );

  // Voice settings per-user isolation + selectedSpeaker/speaker acceptance + validation
  const saveVoiceA = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { selectedSpeaker: 'shubh', pace: 1.15 }
  });
  assert.equal(saveVoiceA.res.status, 200);
  assert.equal(saveVoiceA.json.selectedSpeaker, 'shubh');
  assert.equal(saveVoiceA.json.settings.selectedSpeaker, 'shubh');
  assert.equal(saveVoiceA.json.pace, 1.15);

  const voiceA = await api('/api/settings/voice', { headers: { Authorization: `Bearer ${tokenA}` } });
  assert.equal(voiceA.json.selectedSpeaker, 'shubh');
  assert.equal(voiceA.json.pace, 1.15);

  const voiceB = await api('/api/settings/voice', { headers: { Authorization: `Bearer ${tokenB}` } });
  assert.equal(voiceB.json.selectedSpeaker, 'priya');
  assert.equal(voiceB.json.pace, 1.0);

  const badSpeaker = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { speaker: 'nonexistent_speaker' }
  });
  assert.equal(badSpeaker.res.status, 400);

  const badPace = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { pace: 9.9 }
  });
  assert.equal(badPace.res.status, 400);

  // Non-number boolean / blank string pace -> 400 (no Number(true) coercion)
  const boolPace = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { pace: true }
  });
  assert.equal(boolPace.res.status, 400);

  const blankPace = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { pace: '   ' }
  });
  assert.equal(blankPace.res.status, 400);

  // Empty selectedSpeaker falls back to speaker
  const emptySelectedSpeaker = await api('/api/settings/voice', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: { selectedSpeaker: '', speaker: 'priya' }
  });
  assert.equal(emptySelectedSpeaker.res.status, 200);
  assert.equal(emptySelectedSpeaker.json.selectedSpeaker, 'priya');

  // >2MB JSON payload -> 413 PAYLOAD_TOO_LARGE
  const oversized = await api('/api/turn', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' },
    rawBody: JSON.stringify({ text: 'a'.repeat(2_200_000) })
  });
  assert.equal(oversized.res.status, 413);
  assert.equal(oversized.json.error, 'PAYLOAD_TOO_LARGE');
});

test('M1-SEC-1: PII redaction, forbidden financial fields, CORS, security headers & malformed JSON handling', async () => {
  const sample =
    'Passenger Raktim Das email raktim@example.com phone +91 9876543210 aadhaar 1234 5678 9012 pan ABCDE1234F pnr 4721903581 Authorization: Bearer abc.def vy_session=secretcookie';
  const redacted = redactString(sample, ['Raktim Das']);
  assert.ok(!redacted.includes('Raktim Das'));
  assert.ok(!redacted.includes('raktim@example.com'));
  assert.ok(!redacted.includes('9876543210'));
  assert.ok(!redacted.includes('1234 5678 9012'));
  assert.ok(!redacted.includes('ABCDE1234F'));
  assert.ok(!redacted.includes('4721903581'));
  assert.ok(!redacted.includes('abc.def'));
  assert.ok(!redacted.includes('secretcookie'));

  const objRedacted = redactValue({
    passengerName: 'Priya Sen',
    notes: 'Booking for Priya Sen phone 9876543210',
    err: new Error('Failed for priya@example.com')
  }) as any;
  assert.equal(objRedacted.passengerName, '[REDACTED]');
  assert.ok(!objRedacted.notes.includes('Priya Sen'));
  assert.ok(!objRedacted.notes.includes('9876543210'));
  assert.ok(!objRedacted.err.message.includes('priya@example.com'));

  assert.throws(() => assertNoForbiddenFinancialFields({ upiPin: '1234' }), ValidationError);
  assert.throws(() => assertNoForbiddenFinancialFields({ nested: { cvv: '999' } }), ValidationError);
  assert.doesNotThrow(() => assertNoForbiddenFinancialFields({ method: 'upi', amount: 500 }));

  // CORS rejection for untrusted origin
  const evilCors = await api('/api/health', {
    headers: { Origin: 'https://evil.example' }
  });
  assert.equal(evilCors.res.status, 403);
  assert.equal(evilCors.res.headers.get('access-control-allow-origin'), null);

  // CORS allowed origin with credentials
  const okCors = await api('/api/health', {
    headers: { Origin: 'http://localhost:5173' }
  });
  assert.equal(okCors.res.status, 200);
  assert.equal(okCors.res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(okCors.res.headers.get('access-control-allow-credentials'), 'true');

  // Security headers
  assert.equal(okCors.res.headers.get('x-powered-by'), null);
  assert.equal(okCors.res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(okCors.res.headers.get('x-frame-options'), 'DENY');
  assert.equal(okCors.res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

  const unauthMe = await api('/api/auth/me');
  assert.equal(unauthMe.res.headers.get('cache-control'), 'no-store');

  // Malformed JSON -> 400 without stack trace
  const badJson = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    rawBody: '{"email":'
  });
  assert.equal(badJson.res.status, 400);
  assert.equal(badJson.json.error, 'INVALID_JSON');

  // Nested Indic names, fullName/name keys, spaced phone variants, +91 without space, Aadhaar, Card, PNR & gsk_/sk- keys
  const nestedRedacted = redactValue({
    booking: {
      passenger: {
        fullName: 'অরিন্দম সেন',
        name: 'राहुल शर्मा'
      }
    },
    summary: 'Ticket for অরিন্দম সেন and राहुल शर्मा'
  }) as any;
  const serializedNested = JSON.stringify(nestedRedacted);
  assert.equal(nestedRedacted.booking.passenger.fullName, '[REDACTED]');
  assert.equal(nestedRedacted.booking.passenger.name, '[REDACTED]');
  assert.ok(!serializedNested.includes('অরিন্দম সেন'), 'Nested fullName leaked');
  assert.ok(!serializedNested.includes('राहुल शर्मा'), 'Nested name leaked');

  const edgePii = redactString(
    'Call +919876543210, +91 9876 543210, 987 654 3210, 9876 543210, फोन:09876543210। आधार:1234-5678-9012। Card 4111 2222 3333 4444 PNR 4721903581 Keys gsk_AbCd_EfGh-IjKlMnOpQrSt1234 sk-AbCd_EfGh-IjKlMnOpQrSt1234'
  );
  assert.ok(!edgePii.includes('9876543210'));
  assert.ok(!edgePii.includes('9876 543210'));
  assert.ok(!edgePii.includes('987 654 3210'));
  assert.ok(!edgePii.includes('1234-5678-9012'));
  assert.ok(!edgePii.includes('4111 2222 3333 4444'));
  assert.ok(!edgePii.includes('4721903581'));
  assert.ok(!edgePii.includes('gsk_'));
  assert.ok(!edgePii.includes('sk-'));
  assert.ok(!edgePii.includes('+[REDACTED_AADHAAR]'), '+919876543210 must not be misclassified as Aadhaar');
  assert.ok(edgePii.includes('फोन:[REDACTED_PHONE]।'));
  assert.ok(edgePii.includes('आधार:[REDACTED_AADHAAR]।'));
  assert.ok(edgePii.includes('[REDACTED_CARD]'));
  assert.ok(edgePii.includes('[REDACTED_REF]'));

  // 2-char ASCII name uses word boundary so "total" is not clobbered
  const shortAscii = redactString('Total fare for Al is 500', ['Al']);
  assert.ok(shortAscii.startsWith('Total fare for [REDACTED_NAME]'));
});

test('M1-HYGIENE-1: Git hygiene and Groq cleanup verified', () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const serverPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'server/package.json'), 'utf8'));
  assert.equal(serverPkg.dependencies?.openai, undefined, 'openai dependency must be removed');

  const sttSrc = fs.readFileSync(path.join(rootDir, 'server/src/adapters/SttProvider.ts'), 'utf8');
  assert.ok(!sttSrc.includes('WhisperSttProvider'));
  assert.ok(!sttSrc.includes('GROQ_API_KEY'));

  const indexSrc = fs.readFileSync(path.join(rootDir, 'server/src/index.ts'), 'utf8');
  assert.ok(!indexSrc.includes('WhisperSttProvider'));
  assert.ok(!indexSrc.includes('GROQ_API_KEY'));

  const lsFiles = execFileSync('git', ['-C', rootDir, 'ls-files'], { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const f of lsFiles) {
    assert.ok(!/(^|\/)\.env(\.|$)/.test(f) || f.endsWith('.example'), `Tracked .env file found: ${f}`);
    assert.ok(!f.includes('audio-cache/'), `Tracked audio-cache file found: ${f}`);
    assert.ok(!/\.db(-wal|-shm)?$/.test(f), `Tracked SQLite DB file found: ${f}`);
  }

  const ignoredCheck = execFileSync(
    'git',
    ['-C', rootDir, 'check-ignore', 'server/.env', 'server/data/voiceyatra.db', 'server/audio-cache/'],
    { encoding: 'utf8' }
  );
  assert.match(ignoredCheck, /server\/\.env/);
  assert.match(ignoredCheck, /voiceyatra\.db/);
});

test('Authenticated conversation, checkout recovery, idempotent receipt and history', async () => {
  const login=await api('/api/auth/register',{method:'POST',body:{name:'Checkout tester',email:'checkout@example.test',password:'SafePassword123!'}});
  const headers={Authorization:'Bearer '+login.json.token};
  let id;
  for(const text of ['Book a train from Kolkata to Delhi tomorrow','yes','1','3AC','yes','Rajdhani','yes','Test Passenger','yes','21','yes','male','yes','confirm']){
    const turn=await api('/api/turn',{method:'POST',headers,body:{text,language:'en',sessionId:id}});
    assert.equal(turn.res.status,200,turn.text);id=turn.json.sessionId;
  }
  for(const [scenario,status] of [['decline','SIMULATED_FAILURE'],['wait','PENDING'],['cancel','CANCELLED']]){
    const paid=await api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario,attempt:'checkout-'+scenario}});
    assert.equal(paid.json.status,status,paid.text);
  }
  const concurrentApproval = () => api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario:'approve',attempt:'checkout-approve'}});
  const [first, replay] = await Promise.all([concurrentApproval(), concurrentApproval()]);
  assert.equal(first.json.status, 'SIMULATED_SUCCESS');
  assert.deepEqual(first.json, replay.json);
  const history=await api('/api/payments/history',{headers});
  assert.equal(history.json.length,1);
  assert.equal(JSON.parse(history.json[0].receipt_json).amount,1850);
  const cancelPath = '/api/payments/history/' + history.json[0].id + '/cancel';
  const other = await api('/api/auth/register', {method:'POST',body:{name:'Other tester',email:'other-checkout@example.test',password:'SafePassword123!'}});
  const forbidden = await api(cancelPath, {method:'POST',headers:{Authorization:'Bearer '+other.json.token}});
  assert.equal(forbidden.res.status, 404);
  for (let attempt = 0; attempt < 2; attempt++) {
    const cancelled = await api(cancelPath, {method:'POST',headers});
    assert.equal(cancelled.json.bookingStatus, 'PROTOTYPE_CANCELLED');
  }
  const updated = await api('/api/payments/history', {headers});
  assert.equal(updated.json[0].booking_status, 'PROTOTYPE_CANCELLED');
});

test('Expired payment window rejects a late simulated charge', async () => {
  const login = await api('/api/auth/register', {method:'POST',body:{name:'Timer tester',email:'timer@example.test',password:'SafePassword123!'}});
  const headers = {Authorization:'Bearer '+login.json.token};
  let id: string | undefined;
  for(const text of ['Book a train from Kolkata to Delhi tomorrow','yes','1','3AC','yes','Rajdhani','yes','Test Passenger','yes','21','yes','male','yes','confirm']){
    const turn=await api('/api/turn',{method:'POST',headers,body:{text,language:'en',sessionId:id}});
    assert.equal(turn.res.status,200,turn.text);id=turn.json.sessionId;
  }
  const stored=getBookingSessionById(id!);
  assert.ok(stored);
  stored.session.timers ??= {};
  stored.session.timers.paymentExpiresAt = Date.now()-1000;
  upsertBookingSession({id:stored.id,userId:stored.userId,session:stored.session,expectedVersion:stored.stateVersion});
  const payment=await api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario:'approve',attempt:'expired-window-try'}});
  assert.equal(payment.res.status,400);
  assert.match(payment.json.message,/expired/i);

  const restarted = await api('/api/payments/' + id + '/restart', { method: 'POST', headers });
  assert.equal(restarted.res.status, 200, restarted.text);
  assert.ok(restarted.json.session.timers.paymentExpiresAt > Date.now());
  const retried = await api('/api/payments/' + id, { method: 'POST', headers, body: { method: 'upi', scenario: 'approve', attempt: 'restarted-window-try' } });
  assert.equal(retried.res.status, 200, retried.text);
  assert.equal(retried.json.status, 'SIMULATED_SUCCESS');
});

test('A failed checkout cannot be applied to a corrected journey', async () => {
  const login = await api('/api/auth/register', {method:'POST',body:{name:'Correction tester',email:'correction@example.test',password:'SafePassword123!'}});
  const headers = {Authorization:'Bearer '+login.json.token};
  let id: string | undefined;
  async function send(phrases: string[]) {
    for (const text of phrases) {
      const turn = await api('/api/turn', {method:'POST',headers,body:{text,language:'en',sessionId:id}});
      assert.equal(turn.res.status, 200, turn.text);
      id = turn.json.sessionId;
    }
  }
  await send(['Book a train from Kolkata to Delhi tomorrow for 1 passenger in 3AC','yes','yes','Rajdhani','yes','Test Passenger','yes','21','yes','male','yes','confirm']);
  const declined = await api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario:'decline',attempt:'initial-decline'}});
  assert.equal(declined.json.status, 'SIMULATED_FAILURE');
  await send(['change date to day after tomorrow','yes','yes','Rajdhani','yes','Test Passenger','yes','21','yes','male','yes','confirm']);
  const approved = await api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario:'approve',attempt:'new-journey-approve'}});
  assert.equal(approved.res.status, 400);
  assert.match(approved.json.message, /earlier journey/);
});

test('Authenticated Howrah search filters every option to the requested class', async () => {
  const login = await api('/api/auth/register', {method:'POST',body:{name:'Class tester',email:'class@example.test',password:'SafePassword123!'}});
  const headers = {Authorization:'Bearer '+login.json.token};
  const route = await api('/api/turn',{method:'POST',headers,body:{text:'Book one train ticket from Howrah to Delhi tomorrow in 3AC',language:'en'}});
  const result = await api('/api/turn',{method:'POST',headers,body:{text:'yes',sessionId:route.json.sessionId,language:'en'}});
  assert.equal(result.json.session.state, 'S2');
  assert.ok(result.json.options.length > 1);
  assert.ok(result.json.options.every((option: {class:string}) => option.class === '3AC'));
});

test('Authenticated round-trip flight search persists the return date and quotes both legs', async () => {
  const login = await api('/api/auth/register', {method:'POST',body:{name:'Flight tester',email:'flight@example.test',password:'SafePassword123!'}});
  const headers = {Authorization:'Bearer '+login.json.token};
  let id: string | undefined;
  let turn;
  for (const text of ['Book a round trip economy flight from Kolkata to Mumbai tomorrow for 2 adults', 'day after tomorrow']) {
    turn = await api('/api/turn', {method:'POST',headers,body:{text,language:'en',sessionId:id}});
    assert.equal(turn.res.status, 200, turn.text);
    id = turn.json.sessionId;
  }
  assert.equal(turn?.json.session.state, 'S9');
  assert.equal(turn?.json.options[0].name, 'IndiGo');
  assert.equal(turn?.json.options[0].fare, 6900);
  const restored = await api('/api/sessions/'+id, {headers});
  assert.equal(restored.json.session.trip.tripType, 'round_trip');
  assert.ok(restored.json.session.trip.returnDate > restored.json.session.trip.date);
});

test('Flight checkout reconciles adult and infant categories with confirmed ages', async () => {
  const login = await api('/api/auth/register', {method:'POST',body:{name:'Family tester',email:'flight-family@example.test',password:'SafePassword123!'}});
  const headers = {Authorization:'Bearer '+login.json.token};
  let id: string | undefined;
  let turn;
  const phrases = [
    'Book a one-way economy flight from Kolkata to Mumbai tomorrow for 1 adult and 1 infant',
    'IndiGo', 'Dev Example', 'yes', '31', 'yes', 'male', 'yes',
    'Ari Example', 'yes', '0', 'yes', 'male', 'yes', 'confirm'
  ];
  for (const text of phrases) {
    turn = await api('/api/turn', {method:'POST',headers,body:{text,language:'en',sessionId:id}});
    assert.equal(turn.res.status, 200, turn.text);
    id = turn.json.sessionId;
  }
  assert.equal(turn?.json.session.state, 'S6_PAYMENT');
  const payment = await api('/api/payments/'+id,{method:'POST',headers,body:{method:'upi',scenario:'approve',attempt:'family-flight-approval'}});
  assert.equal(payment.json.status, 'SIMULATED_SUCCESS', payment.text);
  const history = await api('/api/payments/history', {headers});
  assert.deepEqual(JSON.parse(history.json[0].receipt_json).categories, { adults: 1, children: 0, infants: 1 });
});
