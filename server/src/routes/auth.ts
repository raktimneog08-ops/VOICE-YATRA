import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  clearAuthCookie,
  extractTokenFromRequest,
  hashPassword,
  hashToken,
  issueAuthSession,
  requireAuth,
  setAuthCookie,
  verifyPassword
} from '../auth/index.js';
import { getDb, withTransaction } from '../db/index.js';
import { revokeAuthSessionByTokenHash } from '../db/repositories/authSessionsRepo.js';
import { createUser, findUserByEmail, toPublicUser } from '../db/repositories/usersRepo.js';
import { upsertVoiceSettings } from '../db/repositories/voiceSettingsRepo.js';
import {
  requireEmail,
  requireLanguage,
  requireNonEmptyString,
  requirePassword,
  ValidationError
} from '../utils/validate.js';

// Pre-computed dummy scrypt hash used to keep login failure timing uniform when email is unknown
const DUMMY_PASSWORD_HASH =
  'scrypt$16384$8$1$000102030405060708090a0b0c0d0e0f$' + '00'.repeat(64);

export const authRouter = Router();

authRouter.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body || {};
    const email = requireEmail(body.email);
    const password = requirePassword(body.password);
    const name = requireNonEmptyString(body.name, 'name', 120);
    const preferredLanguage = requireLanguage(body.preferredLanguage, 'en');

    const existing = findUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        error: 'CONFLICT',
        message: 'Email already registered'
      });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const { user, token } = withTransaction(getDb(), () => {
      const created = createUser({
        id: userId,
        email,
        passwordHash,
        name,
        preferredLanguage
      });

      upsertVoiceSettings(created.id, {});
      const issued = issueAuthSession(created.id);
      return { user: created, token: issued.token };
    });

    setAuthCookie(res, token);

    return res.status(201).json({
      user: toPublicUser(user),
      token
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.code, message: err.message });
    }
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({
        error: 'CONFLICT',
        message: 'Email already registered'
      });
    }
    return next(err);
  }
});

authRouter.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body || {};
    const email = requireEmail(body.email);
    if (typeof body.password !== 'string' || body.password.length === 0 || body.password.length > 128) {
      throw new ValidationError('password must be a non-empty string up to 128 characters');
    }
    const password = body.password;

    const user = findUserByEmail(email);
    if (!user) {
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Invalid email or password'
      });
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Invalid email or password'
      });
    }

    const { token } = issueAuthSession(user.id);
    setAuthCookie(res, token);

    return res.status(200).json({
      user: toPublicUser(user),
      token
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.code, message: err.message });
    }
    return next(err);
  }
});

authRouter.post('/logout', (req: Request, res: Response) => {
  const rawToken = extractTokenFromRequest(req);
  if (rawToken) {
    revokeAuthSessionByTokenHash(hashToken(rawToken));
  }
  clearAuthCookie(res);
  res.status(200).json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  res.status(200).json({ user: req.user });
});
