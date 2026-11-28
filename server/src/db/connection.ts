import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from './migrations.js';

const DEFAULT_DB_PATH = path.resolve(import.meta.dirname, '../../data/voiceyatra.db');

let _db: DatabaseSync | null = null;
let _dbPath: string | null = null;
let _customOverride = false;

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (!configured) return DEFAULT_DB_PATH;
  if (configured === ':memory:' || configured.startsWith('file:')) return configured;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(import.meta.dirname, '../..', configured);
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    if (db.isTransaction) {
      db.exec('COMMIT');
    }
    return result;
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

export function initDatabase(customPath?: string): DatabaseSync {
  const targetPath = customPath !== undefined ? customPath : resolveDatabasePath();
  const isOverride = customPath !== undefined;

  if (_db && _dbPath === targetPath && _customOverride === isOverride) {
    return _db;
  }

  if (_db) {
    closeDb();
  }

  if (targetPath !== ':memory:' && !targetPath.startsWith('file:')) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath, {
    timeout: 5000,
    enableForeignKeyConstraints: true
  });

  db.exec(
    'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;'
  );

  runMigrations(db);

  _db = db;
  _dbPath = targetPath;
  _customOverride = isOverride;
  return db;
}

export function getDb(): DatabaseSync {
  const envPath = resolveDatabasePath();
  if (_db && (_customOverride || _dbPath === envPath)) {
    return _db;
  }
  return initDatabase();
}

export function closeDb(): void {
  if (_db) {
    try {
      _db.close();
    } finally {
      _db = null;
      _dbPath = null;
      _customOverride = false;
    }
  }
}
