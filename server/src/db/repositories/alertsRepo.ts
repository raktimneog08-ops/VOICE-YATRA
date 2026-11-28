import { getDb } from '../connection.js';

export interface AlertRecord {
  id: string;
  userId: string;
  sessionId: string | null;
  bookingType: 'train' | 'flight';
  origin: string;
  destination: string;
  travelDate: string;
  opensAt: string;
  status: 'SCHEDULED' | 'TRIGGERED' | 'CANCELLED';
  createdAt: string;
}

export function createAlert(input: {
  id: string;
  userId: string;
  sessionId?: string | null;
  bookingType?: 'train' | 'flight';
  origin: string;
  destination: string;
  travelDate: string;
  opensAt: string;
}): AlertRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const bookingType = input.bookingType || 'train';

  db.prepare(
    `INSERT INTO alerts (id, user_id, session_id, booking_type, origin, destination, travel_date, opens_at, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SCHEDULED', ?)`
  ).run(
    input.id,
    input.userId,
    input.sessionId ?? null,
    bookingType,
    input.origin,
    input.destination,
    input.travelDate,
    input.opensAt,
    now
  );

  return {
    id: input.id,
    userId: input.userId,
    sessionId: input.sessionId ?? null,
    bookingType,
    origin: input.origin,
    destination: input.destination,
    travelDate: input.travelDate,
    opensAt: input.opensAt,
    status: 'SCHEDULED',
    createdAt: now
  };
}

export function listUserAlerts(userId: string): AlertRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, user_id, session_id, booking_type, origin, destination, travel_date, opens_at, status, created_at
       FROM alerts
       WHERE user_id = ?
       ORDER BY created_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map(row => ({
    id: String(row.id),
    userId: String(row.user_id),
    sessionId: row.session_id ? String(row.session_id) : null,
    bookingType: String(row.booking_type) as 'train' | 'flight',
    origin: String(row.origin),
    destination: String(row.destination),
    travelDate: String(row.travel_date),
    opensAt: String(row.opens_at),
    status: String(row.status) as 'SCHEDULED' | 'TRIGGERED' | 'CANCELLED',
    createdAt: String(row.created_at)
  }));
}
