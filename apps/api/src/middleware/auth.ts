import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';

export type UserRole = 'OWNER' | 'BROKER' | 'PROSPECTIVE_TENANT' | 'ACTIVE_TENANT' | 'FACILITY_MANAGER' | 'ADMIN';
export interface JwtUserPayload { sub: string; email: string; role: UserRole; fullName: string; type: 'access' | 'refresh'; }

export function signAccessToken(u: { id: string; email: string; role: UserRole; fullName: string }): string {
  return jwt.sign({ sub: u.id, email: u.email, role: u.role, fullName: u.fullName, type: 'access' }, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'] });
}
export function signRefreshToken(u: { id: string; email: string; role: UserRole; fullName: string }): string {
  return jwt.sign({ sub: u.id, email: u.email, role: u.role, fullName: u.fullName, type: 'refresh', jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_TTL as jwt.SignOptions['expiresIn'] });
}
export function hashToken(token: string): string { return crypto.createHash('sha256').update(token).digest('hex'); }

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
  try {
    const decoded = jwt.verify(header.slice(7).trim(), env.JWT_ACCESS_SECRET) as JwtUserPayload;
    if (decoded.type !== 'access') return next(new AppError(401, 'INVALID_TOKEN_TYPE', 'Access token required.'));
    req.user = { id: decoded.sub, email: decoded.email, role: decoded.role, fullName: decoded.fullName };
    next();
  } catch { next(new AppError(401, 'INVALID_OR_EXPIRED_TOKEN', 'Session token is invalid or expired.')); }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(header.slice(7).trim(), env.JWT_ACCESS_SECRET) as JwtUserPayload;
      if (decoded.type === 'access') req.user = { id: decoded.sub, email: decoded.email, role: decoded.role, fullName: decoded.fullName };
    } catch { /* ignore */ }
  }
  next();
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'FORBIDDEN', `Role ${req.user.role} is not permitted for this action.`));
    next();
  };
}
