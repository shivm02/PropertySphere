import fs from 'fs';
import path from 'path';
import { pool } from './pool';

export async function runMigrations(): Promise<string[]> {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const candidates = [path.resolve(__dirname, 'migrations'), path.resolve(process.cwd(), 'src/db/migrations')];
  const migrationsDir = candidates.find((d) => fs.existsSync(d));
  if (!migrationsDir) throw new Error('Migrations directory not found');

  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  const applied: string[] = [];
  for (const file of files) {
    const existing = await pool.query('SELECT version FROM schema_migrations WHERE version = $1', [file]);
    if (existing.rowCount && existing.rowCount > 0) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied.push(file);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  return applied;
}

if (require.main === module) {
  runMigrations().then((a) => { console.log(JSON.stringify({ event: 'migrations_complete', applied: a })); return pool.end(); }).catch((e) => { console.error(e); process.exit(1); });
}
