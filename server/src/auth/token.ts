import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  createAuthSession,
  findActiveAuthSessionByTokenHash,
  touchAuthSession,
  type ActiveAuthSession
} from '../db/repositories/authSessionsRepo.js';

export const AUTH_COOKIE_NAME = 'vy_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DEV_FALLBACK_SECRET = 'voiceyatra-dev-fallback-secret-change-in-production-32chars';

export function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim() || '';
  if (process.env.NODE_ENV === 'production') {
    if (configured.length < 32) {
      throw new Error('AUTH_SECRET must be set to at least 32 characters in production');
    }
    return configured;
  }
  return configured.length >= 16 ? configured : DEV_FALLBACK_SECRET;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signSessionId(authSessionId: string): string {
  return crypto
    .createHmac('sha256', getAuthSecret())
    .update(authSessionId)
    .digest('base64url');
}

export function verifySignedTokenFormat(rawToken: string): { authSessionId: string; sig: string } | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0 || dotIdx === rawToken.length - 1) return null;
  if (rawToken.indexOf('.', dotIdx + 1) !== -1) return null;

  const authSessionId = rawToken.slice(0, dotIdx);
  const sig = rawToken.slice(dotIdx + 1);
  if (!authSessionId || !sig) return null;

  const expectedSig = signSessionId(authSessionId);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  return { authSessionId, sig };
}

export function issueAuthSession(userId: string): {
  authSessionId: string;
  token: string;
  expiresAt: string;
} {
  const authSessionId = crypto.randomUUID();
  const sig = signSessionId(authSessionId);
  const token = `${authSessionId}.${sig}`;
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  createAuthSession({
    id: authSessionId,
    userId,
    tokenHash,
    expiresAt
  });

  return { authSessionId, token, expiresAt };
}

export function verifyAuthToken(rawToken: string): ActiveAuthSession | null {
  const parsed = verifySignedTokenFormat(rawToken);
  if (!parsed) return null;

  const tokenHash = hashToken(rawToken);
  const active = findActiveAuthSessionByTokenHash(tokenHash);
  if (!active || active.authSessionId !== parsed.authSessionId) {
    return null;
  }

  touchAuthSession(active.authSessionId);
  return active;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[AUTH_COOKIE_NAME];
  if (cookieToken && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return null;
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_MS
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
}
