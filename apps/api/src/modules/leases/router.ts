import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { canAccessLease } from '../../middleware/authorize';
import { AppError } from '../../middleware/errorHandler';
import { createSandboxEsignEnvelope } from '../integrations/service';
import { generateMonthlyRentSchedule, validateLeaseActivationRequirements } from './lifecycle';
import { recordAudit } from '../audit';
import { enqueueJobSafe } from '../../jobs/queue';

export const leasesRouter = Router();

leasesRouter.get('/', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `l.owner_id = $${params.length}`; }
    else if (req.user!.role === 'ACTIVE_TENANT' || req.user!.role === 'PROSPECTIVE_TENANT') { params.push(req.user!.id); where = `l.tenant_id = $${params.length}`; }
    else if (req.user!.role === 'BROKER') { params.push(req.user!.id); where = `l.broker_id = $${params.length}`; }
    const rows = await pool.query(
      `SELECT l.*, u.unit_code, p.name AS property_name, p.neighborhood, t.full_name AS tenant_name, t.email AS tenant_email, o.full_name AS owner_name, d.held_amount AS deposit_held, d.status AS deposit_status
       FROM leases l JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id JOIN users t ON t.id = l.tenant_id JOIN users o ON o.id = l.owner_id LEFT JOIN deposits d ON d.lease_id = l.id
       WHERE ${where} ORDER BY l.created_at DESC`, params
    );
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

leasesRouter.post('/', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({
      applicationId: z.string().uuid().optional(), unitId: z.string().uuid(), tenantId: z.string().uuid(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      monthlyRent: z.number().positive(), securityDeposit: z.number().nonnegative(), dueDayOfMonth: z.number().int().min(1).max(28).default(5)
    }).parse(req.body);
    if (new Date(body.endDate) <= new Date(body.startDate)) throw new AppError(400, 'INVALID_DATES', 'Lease end date must be after start date.');

    const created = await withTransaction(async (client) => {
      const unitRes = await client.query('SELECT u.*, p.owner_id, p.broker_id FROM units u JOIN properties p ON p.id = u.property_id WHERE u.id = $1 FOR UPDATE', [body.unitId]);
      if (!unitRes.rowCount) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
      const unit = unitRes.rows[0];
      if (req.user!.role === 'OWNER' && unit.owner_id !== req.user!.id) throw new AppError(403, 'FORBIDDEN', 'You do not own this unit.');
      if (body.applicationId) {
        const appRes = await client.query('SELECT * FROM applications WHERE id = $1 FOR UPDATE', [body.applicationId]);
        if (!appRes.rowCount) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
        if (appRes.rows[0].status !== 'APPROVED') throw new AppError(409, 'APPLICATION_NOT_APPROVED', 'Cannot draft a lease until the application is APPROVED.');
        await client.query("UPDATE applications SET status = 'LEASE_CREATED', updated_at = NOW() WHERE id = $1", [body.applicationId]);
      }
      const overlap = await client.query(`SELECT id FROM leases WHERE unit_id = $1 AND status IN ('ACTIVE','PENDING_SIGNATURE') AND daterange(start_date, end_date, '[)') && daterange($2::date, $3::date, '[)')`, [body.unitId, body.startDate, body.endDate]);
      if (overlap.rowCount && overlap.rowCount > 0) throw new AppError(409, 'OVERLAPPING_LEASE_CONFLICT', 'A unit cannot have overlapping active or pending-signature leases.');

      const leaseRes = await client.query(
        `INSERT INTO leases(unit_id, application_id, owner_id, tenant_id, broker_id, start_date, end_date, monthly_rent, security_deposit, due_day_of_month, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'DRAFT') RETURNING *`,
        [body.unitId, body.applicationId || null, unit.owner_id, body.tenantId, unit.broker_id, body.startDate, body.endDate, body.monthlyRent, body.securityDeposit, body.dueDayOfMonth]
      );
      await client.query(`INSERT INTO deposits(lease_id, tenant_id, required_amount, held_amount, status) VALUES ($1,$2,$3,0,'PENDING')`, [leaseRes.rows[0].id, body.tenantId, body.securityDeposit]);
      await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'LEASE_DRAFTED', entityType: 'LEASE', entityId: leaseRes.rows[0].id, requestId: req.requestId }, client);
      return leaseRes.rows[0];
    });
    res.status(201).json({ data: created });
  } catch (err) { next(err); }
});

leasesRouter.post('/:id/send-esign', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const result = await withTransaction(async (client) => {
      const leaseRes = await client.query('SELECT l.*, t.email AS tenant_email, o.email AS owner_email FROM leases l JOIN users t ON t.id = l.tenant_id JOIN users o ON o.id = l.owner_id WHERE l.id = $1 FOR UPDATE', [req.params.id]);
      if (!leaseRes.rowCount) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
      const lease = leaseRes.rows[0];
      if (!canAccessLease(req.user!, lease)) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
      if (lease.status !== 'DRAFT') throw new AppError(409, 'INVALID_STATE', 'Only DRAFT leases can be sent for e-signature.');
      const envelope = createSandboxEsignEnvelope(lease.id, lease.tenant_email, lease.owner_email);
      const updated = await client.query(`UPDATE leases SET status = 'PENDING_SIGNATURE', esign_envelope_id = $1, esign_status = 'SENT_SANDBOX', updated_at = NOW() WHERE id = $2 RETURNING *`, [envelope.envelopeId, lease.id]);
      return { lease: updated.rows[0], envelope };
    });
    res.json({ data: result });
  } catch (err) { next(err); }
});

leasesRouter.post('/:id/sign-sandbox', authenticate, async (req, res, next) => {
  try {
    const leaseRes = await pool.query('SELECT * FROM leases WHERE id = $1', [req.params.id]);
    if (!leaseRes.rowCount) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
    const lease = leaseRes.rows[0];
    if (!canAccessLease(req.user!, lease)) throw new AppError(403, 'FORBIDDEN', 'Only lease parties can sign.');
    if (lease.esign_status !== 'SENT_SANDBOX') throw new AppError(409, 'ESIGN_NOT_SENT', 'Sandbox e-signature envelope must be sent first.');
    const updated = await pool.query(`UPDATE leases SET esign_status = 'SIGNED_SANDBOX', esign_signed_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`, [lease.id]);
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'LEASE_SIGNED_SANDBOX', entityType: 'LEASE', entityId: lease.id, requestId: req.requestId, metadata: { legallyBinding: false } });
    res.json({ data: updated.rows[0], disclaimer: 'Sandbox signature recorded for testing only. Not legally binding.' });
  } catch (err) { next(err); }
});

leasesRouter.post('/:id/activate', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const activated = await withTransaction(async (client) => {
      const leaseRes = await client.query('SELECT l.*, a.status AS application_status FROM leases l LEFT JOIN applications a ON a.id = l.application_id WHERE l.id = $1 FOR UPDATE', [req.params.id]);
      if (!leaseRes.rowCount) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
      const lease = leaseRes.rows[0];
      if (!canAccessLease(req.user!, lease)) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
      await client.query('SELECT id FROM units WHERE id = $1 FOR UPDATE', [lease.unit_id]);
      const check = validateLeaseActivationRequirements({ applicationStatus: lease.application_status, esignStatus: lease.esign_status, depositVerified: Boolean(lease.deposit_verified), currentLeaseStatus: lease.status });
      if (!check.ok) throw new AppError(409, 'ACTIVATION_PRECONDITION_FAILED', check.reason || 'Preconditions not satisfied.');
      const updated = await client.query(`UPDATE leases SET status = 'ACTIVE', activated_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING *`, [lease.id]);
      await client.query("UPDATE units SET status = 'OCCUPIED', updated_at = NOW() WHERE id = $1", [lease.unit_id]);
      await client.query("UPDATE listings SET status = 'LEASED', updated_at = NOW() WHERE unit_id = $1 AND status = 'PUBLISHED'", [lease.unit_id]);
      await client.query("UPDATE users SET role = 'ACTIVE_TENANT' WHERE id = $1 AND role = 'PROSPECTIVE_TENANT'", [lease.tenant_id]);
      const installments = generateMonthlyRentSchedule(new Date(lease.start_date).toISOString().slice(0, 10), new Date(lease.end_date).toISOString().slice(0, 10), Number(lease.monthly_rent), Number(lease.due_day_of_month));
      for (const inst of installments) {
        await client.query(`INSERT INTO rent_schedules(lease_id, period_start, period_end, due_date, amount_due, status) VALUES ($1,$2,$3,$4,$5,'PENDING') ON CONFLICT (lease_id, due_date) DO NOTHING`, [lease.id, inst.periodStart, inst.periodEnd, inst.dueDate, inst.amountDue]);
      }
      await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'LEASE_ACTIVATED', entityType: 'LEASE', entityId: lease.id, requestId: req.requestId, metadata: { installmentsGenerated: installments.length } }, client);
      return { lease: updated.rows[0], installmentsGenerated: installments.length };
    });
    await enqueueJobSafe('send_notification', { to: 'tenant@propertysphere.local', subject: `Lease ${activated.lease.id} activated`, body: `Your lease is now ACTIVE with ${activated.installmentsGenerated} scheduled rent installments.` });
    res.json({ data: activated });
  } catch (err) { next(err); }
});

leasesRouter.post('/:id/renew', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({ newEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), newMonthlyRent: z.number().positive() }).parse(req.body);
    const renewed = await withTransaction(async (client) => {
      const currentRes = await client.query('SELECT * FROM leases WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!currentRes.rowCount) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
      const cur = currentRes.rows[0];
      if (!canAccessLease(req.user!, cur)) throw new AppError(403, 'FORBIDDEN', 'Access denied.');
      if (cur.status !== 'ACTIVE') throw new AppError(409, 'INVALID_STATE', 'Only ACTIVE leases can be renewed.');
      const nextStart = new Date(cur.end_date); nextStart.setUTCDate(nextStart.getUTCDate() + 1);
      const nextStartStr = nextStart.toISOString().slice(0, 10);
      if (new Date(body.newEndDate) <= nextStart) throw new AppError(400, 'INVALID_DATES', 'Renewal end date must be after current lease end date.');
      const child = await client.query(
        `INSERT INTO leases(unit_id, owner_id, tenant_id, broker_id, start_date, end_date, monthly_rent, security_deposit, due_day_of_month, status, parent_lease_id, deposit_verified)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'DRAFT',$10,TRUE) RETURNING *`,
        [cur.unit_id, cur.owner_id, cur.tenant_id, cur.broker_id, nextStartStr, body.newEndDate, body.newMonthlyRent, cur.security_deposit, cur.due_day_of_month, cur.id]
      );
      await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'LEASE_RENEWAL_DRAFTED', entityType: 'LEASE', entityId: child.rows[0].id, requestId: req.requestId, metadata: { parentLeaseId: cur.id } }, client);
      return child.rows[0];
    });
    res.status(201).json({ data: renewed });
  } catch (err) { next(err); }
});
