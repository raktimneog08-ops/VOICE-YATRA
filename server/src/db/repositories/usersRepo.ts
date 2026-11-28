import type { Language } from '../../prompts.js';
import { getDb } from '../connection.js';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  preferredLanguage: Language;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  preferredLanguage: Language;
}

function mapUserRow(row: Record<string, unknown> | undefined): UserRecord | null {
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    name: String(row.name),
    preferredLanguage: String(row.preferred_language) as Language,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    preferredLanguage: user.preferredLanguage
  };
}

export function createUser(input: {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  preferredLanguage?: Language;
}): UserRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const preferredLanguage = input.preferredLanguage || 'en';

  db.prepare(
    `INSERT INTO users (id, email, password_hash, name, preferred_language, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(input.id, normalizedEmail, input.passwordHash, input.name.trim(), preferredLanguage, now, now);

  return {
    id: input.id,
    email: normalizedEmail,
    passwordHash: input.passwordHash,
    name: input.name.trim(),
    preferredLanguage,
    createdAt: now,
    updatedAt: now
  };
}

export function findUserByEmail(email: string): UserRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, email, password_hash, name, preferred_language, created_at, updated_at
       FROM users
       WHERE email = ?`
    )
    .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
  return mapUserRow(row);
}

export function findUserById(id: string): UserRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, email, password_hash, name, preferred_language, created_at, updated_at
       FROM users
       WHERE id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  return mapUserRow(row);
}
