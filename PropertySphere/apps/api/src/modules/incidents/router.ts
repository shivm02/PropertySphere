import { Router } from 'express';
import { pool, withTransaction } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { enqueueJobSafe } from '../../jobs/queue';
import { recordAudit } from '../audit';

export const incidentsRouter = Router();
incidentsRouter.use(authenticate, requireRoles('ADMIN','OWNER'));

incidentsRouter.get('/diagnostics', async (_req, res, next) => {
  try {
    const [availabilityDrift, paymentMismatches, docDenied, failedJobs, recentAudits] = await Promise.all([
      pool.query(`SELECT u.id, u.unit_code, u.status AS unit_status, p.name AS property_name, (SELECT COUNT(*)::int FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE') AS active_lease_count FROM units u JOIN properties p ON p.id = u.property_id WHERE (u.status != 'OCCUPIED' AND EXISTS (SELECT 1 FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE')) OR (u.status = 'OCCUPIED' AND NOT EXISTS (SELECT 1 FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE'))`),
      pool.query(`SELECT id, lease_id, payment_type, expected_amount, amount, provider_reference, mismatch_reason, created_at FROM payments WHERE status = 'MISMATCH_FLAGGED' ORDER BY created_at DESC LIMIT 20`),
      pool.query(`SELECT id, actor_id, actor_role, entity_id, request_id, created_at FROM audit_logs WHERE action = 'DOCUMENT_ACCESS_DENIED' ORDER BY created_at DESC LIMIT 20`),
      pool.query(`SELECT * FROM failed_jobs ORDER BY created_at DESC LIMIT 20`),
      pool.query(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 25`)
    ]);
    res.json({ data: { availabilityDrift: availabilityDrift.rows, paymentMismatches: paymentMismatches.rows, documentAccessDeniedEvents: docDenied.rows, failedJobs: failedJobs.rows, recentAudits: recentAudits.rows } });
  } catch (err) { next(err); }
});

incidentsRouter.post('/reconcile-availability', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const fixed = await withTransaction(async (client) => {
      const occupy = await client.query(`UPDATE units u SET status = 'OCCUPIED', updated_at = NOW() WHERE u.status != 'OCCUPIED' AND EXISTS (SELECT 1 FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE') RETURNING u.id, u.unit_code`);
      const release = await client.query(`UPDATE units u SET status = 'AVAILABLE', updated_at = NOW() WHERE u.status = 'OCCUPIED' AND NOT EXISTS (SELECT 1 FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE') RETURNING u.id, u.unit_code`);
      await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'AVAILABILITY_RECONCILED', entityType: 'SYSTEM', entityId: 'units', requestId: req.requestId, metadata: { markedOccupied: occupy.rowCount, markedAvailable: release.rowCount } }, client);
      return { markedOccupied: occupy.rows, markedAvailable: release.rows };
    });
    res.json({ data: fixed });
  } catch (err) { next(err); }
});

incidentsRouter.post('/failed-jobs/:id/retry', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const jobRes = await pool.query('SELECT * FROM failed_jobs WHERE id = $1', [req.params.id]);
    if (!jobRes.rowCount) { res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Failed job record not found.' } }); return; }
    await enqueueJobSafe(jobRes.rows[0].job_name, jobRes.rows[0].payload);
    await pool.query("UPDATE failed_jobs SET status = 'RETRIED', updated_at = NOW() WHERE id = $1", [jobRes.rows[0].id]);
    res.json({ data: { retried: true, jobId: jobRes.rows[0].id } });
  } catch (err) { next(err); }
});
