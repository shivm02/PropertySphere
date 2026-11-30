import { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool';

export function withIdempotency() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = req.headers['idempotency-key'] as string | undefined;
    if (!key || key.trim().length < 6) return next();
    try {
      const existing = await pool.query('SELECT status_code, response_body FROM idempotency_keys WHERE key = $1', [key.trim()]);
      if (existing.rowCount && existing.rowCount > 0) {
        res.setHeader('x-idempotent-replay', 'true');
        res.status(existing.rows[0].status_code).json(existing.rows[0].response_body);
        return;
      }
      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (res.statusCode >= 200 && res.statusCode < 500) {
          pool.query(
            `INSERT INTO idempotency_keys(key, user_id, method, path, status_code, response_body) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (key) DO NOTHING`,
            [key.trim(), req.user?.id || null, req.method, req.originalUrl, res.statusCode, JSON.stringify(body)]
          ).catch(() => {});
        }
        return originalJson(body);
      }) as Response['json'];
      next();
    } catch (err) { next(err); }
  };
}
