import type { Language } from '../../prompts.js';
import { getDb } from '../connection.js';
import type { PublicUser } from './usersRepo.js';

export interface ActiveAuthSession {
  authSessionId: string;
  userId: string;
  expiresAt: string;
  user: PublicUser;
}

export function createAuthSession(input: {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
}): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, revoked_at, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?)`
  ).run(input.id, input.userId, input.tokenHash, input.expiresAt, now, now);
}

export function findActiveAuthSessionByTokenHash(
  tokenHash: string,
  nowIso: string = new Date().toISOString()
): ActiveAuthSession | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         s.id AS auth_session_id,
         s.user_id AS user_id,
         s.expires_at AS expires_at,
         u.email AS email,
         u.name AS name,
         u.preferred_language AS preferred_language
       FROM auth_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
         AND s.revoked_at IS NULL
         AND s.expires_at > ?`
    )
    .get(tokenHash, nowIso) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    authSessionId: String(row.auth_session_id),
    userId: String(row.user_id),
    expiresAt: String(row.expires_at),
    user: {
      id: String(row.user_id),
      email: String(row.email),
      name: String(row.name),
      preferredLanguage: String(row.preferred_language) as Language
    }
  };
}

export function touchAuthSession(id: string, nowIso: string = new Date().toISOString()): void {
  const db = getDb();
  db.prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?').run(nowIso, id);
}

export function revokeAuthSessionByTokenHash(
  tokenHash: string,
  nowIso: string = new Date().toISOString()
): boolean {
  const db = getDb();
  const res = db
    .prepare('UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .run(nowIso, tokenHash);
  return Number(res.changes) > 0;
}

export function revokeUserAuthSessions(
  userId: string,
  nowIso: string = new Date().toISOString()
): number {
  const db = getDb();
  const res = db
    .prepare('UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
    .run(nowIso, userId);
  return Number(res.changes);
}
