import type { NextFunction, Request, Response } from 'express';
import type { PublicUser } from '../db/repositories/usersRepo.js';
import { extractTokenFromRequest, verifyAuthToken } from './token.js';

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
      authSessionId?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const rawToken = extractTokenFromRequest(req);
  if (!rawToken) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required'
    });
    return;
  }

  const active = verifyAuthToken(rawToken);
  if (!active) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required'
    });
    return;
  }

  req.user = active.user;
  req.authSessionId = active.authSessionId;
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const rawToken = extractTokenFromRequest(req);
  if (rawToken) {
    const active = verifyAuthToken(rawToken);
    if (active) {
      req.user = active.user;
      req.authSessionId = active.authSessionId;
    }
  }
  next();
}
