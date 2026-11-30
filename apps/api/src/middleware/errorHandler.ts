import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(public statusCode: number, public code: string, message: string, public details?: unknown) { super(message); }
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.requestId || 'unknown';
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message, details: err.details, requestId } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Input validation failed', details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })), requestId } });
    return;
  }
  const pgErr = err as { code?: string; constraint?: string };
  if (pgErr && pgErr.code) {
    if (pgErr.code === '23P01' || pgErr.constraint === 'no_overlapping_active_leases') {
      res.status(409).json({ error: { code: 'OVERLAPPING_LEASE_CONFLICT', message: 'A unit cannot have overlapping active or pending-signature leases.', requestId } });
      return;
    }
    if (pgErr.code === '23505') {
      if (pgErr.constraint === 'uq_active_application_per_unit') {
        res.status(409).json({ error: { code: 'DUPLICATE_APPLICATION', message: 'You already have an active application for this unit.', requestId } });
        return;
      }
      res.status(409).json({ error: { code: 'CONFLICT', message: 'A record with these unique details already exists.', requestId } });
      return;
    }
    if (pgErr.code === '22P02') {
      res.status(400).json({ error: { code: 'INVALID_IDENTIFIER', message: 'Malformed identifier or input format.', requestId } });
      return;
    }
  }
  if (process.env.NODE_ENV !== 'test') console.error(JSON.stringify({ level: 'error', event: 'unhandled_exception', requestId, err: String(err) }));
  res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred. Reference your request ID.', requestId } });
}
