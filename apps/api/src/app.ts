import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { env } from './config/env';
import { checkDbHealth } from './db/pool';
import { appMetrics, requestContextMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/router';
import { propertiesRouter } from './modules/properties/router';
import { listingsRouter } from './modules/listings/router';
import { inquiriesRouter } from './modules/inquiries/router';
import { applicationsRouter } from './modules/applications/router';
import { leasesRouter } from './modules/leases/router';
import { rentRouter } from './modules/rent/router';
import { maintenanceRouter } from './modules/maintenance/router';
import { documentsRouter } from './modules/documents/router';
import { analyticsRouter } from './modules/analytics/router';
import { incidentsRouter } from './modules/incidents/router';

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((s) => s.trim());
  app.use(cors({ origin: (origin, cb) => (!origin || allowedOrigins.includes(origin) || env.NODE_ENV !== 'production') ? cb(null, true) : cb(new Error('Origin not permitted')), credentials: true }));
  app.use(express.json({ limit: '6mb' }));
  app.use(requestContextMiddleware);
  app.use('/api/', rateLimit({ windowMs: 60 * 1000, max: env.NODE_ENV === 'test' ? 1000 : 240, standardHeaders: true, legacyHeaders: false }));

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'propertysphere-api', version: env.APP_VERSION, env: env.APP_ENV }));
  app.get('/ready', async (_req, res) => { const ok = await checkDbHealth(); res.status(ok ? 200 : 503).json({ status: ok ? 'ready' : 'not_ready', database: ok ? 'up' : 'down' }); });
  app.get('/metrics', (_req, res) => res.json(appMetrics));

  const specPath = [path.resolve(process.cwd(), '../../docs/openapi.yaml'), path.resolve(process.cwd(), 'docs/openapi.yaml')].find((p) => fs.existsSync(p));
  if (specPath) {
    try {
      const doc = YAML.parse(fs.readFileSync(specPath, 'utf8'));
      app.use('/docs', swaggerUi.serve, swaggerUi.setup(doc));
      app.get('/api/v1/openapi.json', (_req, res) => res.json(doc));
    } catch { /* ignore */ }
  }

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/properties', propertiesRouter);
  app.use('/api/v1/listings', listingsRouter);
  app.use('/api/v1/inquiries', inquiriesRouter);
  app.use('/api/v1/applications', applicationsRouter);
  app.use('/api/v1/leases', leasesRouter);
  app.use('/api/v1/rent', rentRouter);
  app.use('/api/v1/maintenance', maintenanceRouter);
  app.use('/api/v1/documents', documentsRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/incidents', incidentsRouter);

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found.`, requestId: req.requestId } }));
  app.use(errorHandler);
  return app;
}
