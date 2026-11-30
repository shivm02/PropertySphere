import { PoolClient } from 'pg';
import { pool } from '../db/pool';

export async function recordAudit(entry: { actorId?: string | null; actorRole?: string | null; action: string; entityType: string; entityId: string; requestId?: string; metadata?: Record<string, unknown> }, client?: PoolClient): Promise<void> {
  const runner = client || pool;
  await runner.query(
    `INSERT INTO audit_logs(actor_id, actor_role, action, entity_type, entity_id, request_id, metadata) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [entry.actorId || null, entry.actorRole || null, entry.action, entry.entityType, entry.entityId, entry.requestId || null, JSON.stringify(entry.metadata || {})]
  );
}
