import { createApp } from './app';
import { env } from './config/env';
import { pool } from './db/pool';
import { runMigrations } from './db/migrate';
import { runSeed } from './db/seed';

async function bootstrap() {
  if (env.AUTO_MIGRATE === 'true') console.log(JSON.stringify({ level: 'info', event: 'auto_migrate_complete', applied: await runMigrations() }));
  if (env.AUTO_SEED === 'true') console.log(JSON.stringify({ level: 'info', event: 'auto_seed_complete', ...(await runSeed()) }));
  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => console.log(JSON.stringify({ level: 'info', event: 'api_listening', port: env.PORT, env: env.APP_ENV })));
  const shutdown = (signal: string) => { console.log(JSON.stringify({ level: 'info', event: 'graceful_shutdown', signal })); server.close(async () => { await pool.end(); process.exit(0); }); };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => { console.error(JSON.stringify({ level: 'fatal', event: 'bootstrap_failed', err: String(err) })); process.exit(1); });
