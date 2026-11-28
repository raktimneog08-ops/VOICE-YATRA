import type { DatabaseSync } from 'node:sqlite';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '001_initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        preferred_language TEXT NOT NULL DEFAULT 'en' CHECK(preferred_language IN ('en','hi','bn','ta','te')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS auth_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL,
        last_seen_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON auth_sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions(expires_at);

      CREATE TABLE IF NOT EXISTS booking_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','hi','bn','ta','te')),
        booking_type TEXT CHECK(booking_type IN ('train','flight') OR booking_type IS NULL),
        trip_type TEXT NOT NULL DEFAULT 'one_way' CHECK(trip_type IN ('one_way','round_trip')),
        origin TEXT,
        destination TEXT,
        travel_date TEXT,
        return_date TEXT,
        passenger_count INTEGER,
        travel_class TEXT,
        booking_status TEXT NOT NULL DEFAULT 'collecting_details',
        payment_status TEXT NOT NULL DEFAULT 'not_started',
        current_question TEXT,
        state_version INTEGER NOT NULL DEFAULT 1,
        state_json TEXT NOT NULL,
        conversation_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        expires_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_booking_sessions_user_id ON booking_sessions(user_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS voice_settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        tts_provider TEXT NOT NULL DEFAULT 'sarvam',
        model TEXT NOT NULL DEFAULT 'bulbul:v3',
        selected_speaker TEXT NOT NULL DEFAULT 'priya',
        pace REAL NOT NULL DEFAULT 1.0 CHECK(pace >= 0.5 AND pace <= 2.0),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS travel_schedules (
        id TEXT PRIMARY KEY,
        booking_type TEXT NOT NULL CHECK(booking_type IN ('train','flight')),
        operator_name TEXT NOT NULL,
        service_number TEXT NOT NULL,
        origin_name TEXT NOT NULL,
        origin_code TEXT NOT NULL,
        destination_name TEXT NOT NULL,
        destination_code TEXT NOT NULL,
        departure_time TEXT NOT NULL,
        arrival_time TEXT NOT NULL,
        duration_text TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL,
        default_class TEXT NOT NULL,
        base_fare INTEGER NOT NULL,
        classes_json TEXT NOT NULL,
        days_of_week TEXT NOT NULL DEFAULT '1,2,3,4,5,6,7',
        delay_minutes INTEGER NOT NULL DEFAULT 0,
        platform TEXT,
        is_prototype INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_travel_schedules_route ON travel_schedules(booking_type, origin_name, destination_name);

      CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        session_id TEXT REFERENCES booking_sessions(id) ON DELETE SET NULL,
        prototype_ref TEXT NOT NULL UNIQUE,
        booking_type TEXT NOT NULL CHECK(booking_type IN ('train','flight')),
        trip_type TEXT NOT NULL DEFAULT 'one_way' CHECK(trip_type IN ('one_way','round_trip')),
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        travel_date TEXT NOT NULL,
        return_date TEXT,
        outbound_option_id TEXT,
        return_option_id TEXT,
        outbound_snapshot_json TEXT NOT NULL,
        return_snapshot_json TEXT,
        travel_class TEXT NOT NULL,
        passenger_count INTEGER NOT NULL CHECK(passenger_count >= 1 AND passenger_count <= 9),
        total_fare INTEGER NOT NULL,
        fare_breakdown_json TEXT NOT NULL,
        booking_status TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT',
        payment_status TEXT NOT NULL DEFAULT 'CREATED',
        is_prototype INTEGER NOT NULL DEFAULT 1,
        cancellation_reason TEXT,
        cancelled_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(user_id, booking_status);

      CREATE TABLE IF NOT EXISTS passengers (
        id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        passenger_index INTEGER NOT NULL,
        full_name TEXT NOT NULL,
        age INTEGER,
        gender TEXT,
        berth_preference TEXT,
        seat_label TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_passengers_booking_id ON passengers(booking_id, passenger_index);

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        method TEXT NOT NULL CHECK(method IN ('upi','card','netbanking')),
        amount INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        status TEXT NOT NULL CHECK(status IN ('CREATED','PROCESSING','SIMULATED_SUCCESS','SIMULATED_FAILURE','PENDING','CANCELLED')),
        test_scenario TEXT,
        idempotency_key TEXT NOT NULL,
        provider TEXT NOT NULL DEFAULT 'PrototypePaymentProvider',
        transaction_ref TEXT NOT NULL UNIQUE,
        failure_reason TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        is_simulated INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency ON payments(user_id, idempotency_key);
      CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS receipts (
        id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        payment_id TEXT NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        receipt_number TEXT NOT NULL UNIQUE,
        prototype_ref TEXT NOT NULL,
        receipt_json TEXT NOT NULL,
        is_simulated INTEGER NOT NULL DEFAULT 1,
        issued_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_receipts_user_id ON receipts(user_id);

      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        session_id TEXT REFERENCES booking_sessions(id) ON DELETE SET NULL,
        booking_type TEXT NOT NULL DEFAULT 'train' CHECK(booking_type IN ('train','flight')),
        origin TEXT NOT NULL,
        destination TEXT NOT NULL,
        travel_date TEXT NOT NULL,
        opens_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK(status IN ('SCHEDULED','TRIGGERED','CANCELLED')),
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id, created_at DESC);
    `
  }
];

export function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const checkStmt = db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?');
  const insertStmt = db.prepare(
    'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
  );

  for (const migration of MIGRATIONS) {
    const existing = checkStmt.get(migration.version);
    if (existing) continue;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migration.sql);
      insertStmt.run(migration.version, migration.name, new Date().toISOString());
      if (db.isTransaction) {
        db.exec('COMMIT');
      }
    } catch (err) {
      if (db.isTransaction) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // Ignore rollback failure after primary error
        }
      }
      throw err;
    }
  }
}
