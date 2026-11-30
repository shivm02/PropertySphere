import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';

export const appMetrics = { requestsTotal: 0, errorsTotal: 0, byStatus: {} as Record<string, number>, startedAt: new Date().toISOString() };

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: { id: string; email: string; role: 'OWNER' | 'BROKER' | 'PROSPECTIVE_TENANT' | 'ACTIVE_TENANT' | 'FACILITY_MANAGER' | 'ADMIN'; fullName: string };
    }
  }
}

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const reqId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  req.requestId = reqId;
  res.setHeader('x-request-id', reqId);
  const start = process.hrtime.bigint();
  appMetrics.requestsTotal += 1;
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const k = String(res.statusCode);
    appMetrics.byStatus[k] = (appMetrics.byStatus[k] || 0) + 1;
    if (res.statusCode >= 500) appMetrics.errorsTotal += 1;
    if (process.env.NODE_ENV !== 'test') {
      console.log(JSON.stringify({ level: res.statusCode >= 500 ? 'error' : 'info', event: 'http_request', requestId: reqId, method: req.method, path: req.originalUrl, status: res.statusCode, durationMs: Number(ms.toFixed(2)), userRole: req.user?.role || 'ANONYMOUS' }));
    }
  });
  next();
}
