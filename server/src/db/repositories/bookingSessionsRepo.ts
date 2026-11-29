import type { Language } from '../../prompts.js';
import { deserializeBookingState, serializeBookingState } from '../../questionEngine.js';
import type { Session } from '../../stateMachine.js';
import { getDb } from '../connection.js';

export interface StoredBookingSession {
  id: string;
  userId: string;
  stateVersion: number;
  session: Session;
  conversation: unknown[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
}

export function serializeSession(session: Session): string {
  return JSON.stringify({
    ...session,
    bookingState: serializeBookingState(session.bookingState)
  });
}

export function deserializeSession(stateJson: string): Session {
  const parsed = JSON.parse(stateJson) as Session & { bookingState?: unknown };
  const lang = (['en', 'hi', 'bn', 'ta'].includes(parsed.language) ? parsed.language : 'en') as Language;
  const bookingState = deserializeBookingState(parsed.bookingState, parsed.id, lang);
  return {
    ...parsed,
    language: lang,
    trip: parsed.trip || { kind: 'train' },
    failures: parsed.failures || {},
    lastReply: parsed.lastReply || '',
    bookingState
  };
}

export function getBookingSessionById(id: string): StoredBookingSession | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, user_id, state_version, state_json, conversation_json, created_at, updated_at, expires_at
       FROM booking_sessions
       WHERE id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) return null;

  let conversation: unknown[] = [];
  try {
    const parsedConv = JSON.parse(String(row.conversation_json || '[]'));
    if (Array.isArray(parsedConv)) conversation = parsedConv;
  } catch {
    conversation = [];
  }

  return {
    id: String(row.id),
    userId: String(row.user_id),
    stateVersion: Number(row.state_version),
    session: deserializeSession(String(row.state_json)),
    conversation,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    expiresAt: row.expires_at ? String(row.expires_at) : null
  };
}

export function upsertBookingSession(input: {
  id: string;
  userId: string;
  session: Session;
  conversation?: unknown[];
  expectedVersion?: number;
  expiresAt?: string | null;
}): { stateVersion: number } {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT user_id, state_version FROM booking_sessions WHERE id = ?')
    .get(input.id) as { user_id: string; state_version: number } | undefined;

  const b = input.session.bookingState;
  const t = input.session.trip;
  const bookingType = b?.bookingType || t?.kind || null;
  const tripType = t.tripType || 'one_way';
  const origin = b?.origin || t?.source || null;
  const destination = b?.destination || t?.destination || null;
  const travelDate = b?.travelDate || t?.date || null;
  const passengerCount = b?.passengerCount ?? t?.passengerCount ?? null;
  const travelClass = b?.travelClass || t?.class || null;
  const bookingStatus = b?.bookingStatus || 'collecting_details';
  const paymentStatus = b?.paymentStatus || 'not_started';
  const currentQuestion = b?.currentQuestionId || null;
  const stateJson = serializeSession(input.session);
  const conversationJson = JSON.stringify(input.conversation ?? []);

  if (!existing) {
    if (input.expectedVersion !== undefined) throw new Error('SESSION_VERSION_CONFLICT');
    const initialVersion = 1;
    db.prepare(
      `INSERT INTO booking_sessions (
        id, user_id, language, booking_type, trip_type,
        origin, destination, travel_date, return_date,
        passenger_count, travel_class, booking_status, payment_status,
        current_question, state_version, state_json, conversation_json,
        created_at, updated_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.id,
      input.userId,
      input.session.language,
      bookingType,
      tripType,
      origin,
      destination,
      travelDate,
      t.returnDate ?? null,
      passengerCount,
      travelClass,
      bookingStatus,
      paymentStatus,
      currentQuestion,
      initialVersion,
      stateJson,
      conversationJson,
      now,
      now,
      input.expiresAt ?? null
    );
    return { stateVersion: initialVersion };
  }

  if (existing.user_id !== input.userId) {
    throw new Error('SESSION_OWNERSHIP_CONFLICT');
  }

  const currentVersion = Number(existing.state_version);
  if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
    throw new Error('SESSION_VERSION_CONFLICT');
  }

  const nextVersion = currentVersion + 1;
  db.prepare(
    `UPDATE booking_sessions SET
      language = ?,
      booking_type = ?,
      trip_type = ?,
      origin = ?,
      destination = ?,
      travel_date = ?,
      return_date = ?,
      passenger_count = ?,
      travel_class = ?,
      booking_status = ?,
      payment_status = ?,
      current_question = ?,
      state_version = ?,
      state_json = ?,
      conversation_json = COALESCE(?, conversation_json),
      updated_at = ?,
      expires_at = COALESCE(?, expires_at)
     WHERE id = ? AND user_id = ?`
  ).run(
    input.session.language,
    bookingType,
    tripType,
    origin,
    destination,
    travelDate,
    t.returnDate ?? null,
    passengerCount,
    travelClass,
    bookingStatus,
    paymentStatus,
    currentQuestion,
    nextVersion,
    stateJson,
    input.conversation !== undefined ? conversationJson : null,
    now,
    input.expiresAt ?? null,
    input.id,
    input.userId
  );

  return { stateVersion: nextVersion };
}

export function listUserBookingSessions(userId: string): Array<{
  id: string;
  language: Language;
  bookingType: string | null;
  origin: string | null;
  destination: string | null;
  travelDate: string | null;
  bookingStatus: string;
  stateVersion: number;
  updatedAt: string;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, language, booking_type, origin, destination, travel_date, booking_status, state_version, updated_at
       FROM booking_sessions
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map(row => ({
    id: String(row.id),
    language: String(row.language) as Language,
    bookingType: row.booking_type ? String(row.booking_type) : null,
    origin: row.origin ? String(row.origin) : null,
    destination: row.destination ? String(row.destination) : null,
    travelDate: row.travel_date ? String(row.travel_date) : null,
    bookingStatus: String(row.booking_status),
    stateVersion: Number(row.state_version),
    updatedAt: String(row.updated_at)
  }));
}

export function deleteBookingSession(id: string, userId: string): boolean {
  const db = getDb();
  const res = db
    .prepare('DELETE FROM booking_sessions WHERE id = ? AND user_id = ?')
    .run(id, userId);
  return Number(res.changes) > 0;
}
