import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { canAccessLease } from '../../middleware/authorize';
import { withIdempotency } from '../../middleware/idempotency';
import { AppError } from '../../middleware/errorHandler';
import { calculateDepositSettlement } from '../leases/lifecycle';
import { verifyPaymentWebhookSignature } from '../integrations/service';
import { recordAudit } from '../audit';

export const rentRouter = Router();

rentRouter.get('/schedules', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `l.owner_id = $${params.length}`; }
    else if (req.user!.role === 'ACTIVE_TENANT' || req.user!.role === 'PROSPECTIVE_TENANT') { params.push(req.user!.id); where = `l.tenant_id = $${params.length}`; }
    const rows = await pool.query(`SELECT rs.*, l.unit_id, u.unit_code, p.name AS property_name, t.full_name AS tenant_name FROM rent_schedules rs JOIN leases l ON l.id = rs.lease_id JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id JOIN users t ON t.id = l.tenant_id WHERE ${where} ORDER BY rs.due_date ASC`, params);
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

rentRouter.post('/payments', authenticate, withIdempotency(), async (req, res, next) => {
  try {
    const body = z.object({ leaseId: z.string().uuid(), rentScheduleId: z.string().uuid().optional(), paymentType: z.enum(['RENT','DEPOSIT']), amount: z.number().positive() }).parse(req.body);
    const paymentResult = await withTransaction(async (client) => {
      const leaseRes = await client.query('SELECT * FROM leases WHERE id = $1 FOR UPDATE', [body.leaseId]);
      if (!leaseRes.rowCount) throw new AppError(404, 'LEASE_NOT_FOUND', 'Lease not found.');
      const lease = leaseRes.rows[0];
      if (!canAccessLease(req.user!, lease)) throw new AppError(403, 'FORBIDDEN', 'You are not authorized to pay for this lease.');

      if (body.paymentType === 'RENT') {
        if (!body.rentScheduleId) throw new AppError(400, 'SCHEDULE_REQUIRED', 'rentScheduleId is required for RENT payments.');
        const schedRes = await client.query('SELECT * FROM rent_schedules WHERE id = $1 AND lease_id = $2 FOR UPDATE', [body.rentScheduleId, lease.id]);
        if (!schedRes.rowCount) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Rent schedule entry not found.');
        const sched = schedRes.rows[0];
        const expectedAmount = Number((Number(sched.amount_due) - Number(sched.amount_paid)).toFixed(2));
        if (expectedAmount <= 0) throw new AppError(409, 'ALREADY_PAID', 'This rent installment is already paid in full.');
        const isMismatch = Math.abs(body.amount - expectedAmount) > 0.01 && body.amount > expectedAmount;
        const pay = await client.query(
          `INSERT INTO payments(lease_id, rent_schedule_id, payer_id, payment_type, expected_amount, amount, provider_reference, status, mismatch_reason, idempotency_key)
           VALUES ($1,$2,$3,'RENT',$4,$5,$6,$7,$8,$9) RETURNING *`,
          [lease.id, sched.id, req.user!.id, expectedAmount, body.amount, `pay_sbx_${crypto.randomBytes(8).toString('hex')}`, isMismatch ? 'MISMATCH_FLAGGED' : 'SUCCEEDED', isMismatch ? `Overpayment: received ${body.amount}, expected ${expectedAmount}` : null, (req.headers['idempotency-key'] as string) || null]
        );
        if (!isMismatch) {
          const newPaid = Number((Number(sched.amount_paid) + body.amount).toFixed(2));
          const nextStatus = newPaid >= Number(sched.amount_due) ? 'PAID' : 'PARTIAL';
          await client.query(`UPDATE rent_schedules SET amount_paid = $1, status = $2, paid_at = CASE WHEN $2='PAID' THEN NOW() ELSE paid_at END, updated_at = NOW() WHERE id = $3`, [newPaid, nextStatus, sched.id]);
        }
        return pay.rows[0];
      } else {
        const expectedAmount = Number(lease.security_deposit);
        const isMismatch = Math.abs(body.amount - expectedAmount) > 0.01;
        const pay = await client.query(
          `INSERT INTO payments(lease_id, payer_id, payment_type, expected_amount, amount, provider_reference, status, mismatch_reason, idempotency_key)
           VALUES ($1,$2,'DEPOSIT',$3,$4,$5,$6,$7,$8) RETURNING *`,
          [lease.id, req.user!.id, expectedAmount, body.amount, `dep_sbx_${crypto.randomBytes(8).toString('hex')}`, isMismatch ? 'MISMATCH_FLAGGED' : 'SUCCEEDED', isMismatch ? `Deposit mismatch: received ${body.amount}, required ${expectedAmount}` : null, (req.headers['idempotency-key'] as string) || null]
        );
        if (!isMismatch) {
          await client.query(`UPDATE deposits SET held_amount = $1, status = 'HELD', updated_at = NOW() WHERE lease_id = $2`, [body.amount, lease.id]);
          await client.query('UPDATE leases SET deposit_verified = TRUE, updated_at = NOW() WHERE id = $1', [lease.id]);
        }
        return pay.rows[0];
      }
    });
    res.status(201).json({ data: paymentResult });
  } catch (err) { next(err); }
});

rentRouter.post('/webhooks/payment', async (req, res, next) => {
  try {
    const rawBody = JSON.stringify(req.body);
    const sig = req.headers['x-propertysphere-signature'] as string | undefined;
    const validSig = verifyPaymentWebhookSignature(rawBody, sig);
    const parsed = z.object({ eventId: z.string().min(4), eventType: z.enum(['payment.settled','payment.failed']), providerReference: z.string().min(4), amount: z.number().positive(), leaseId: z.string().uuid().optional() }).parse(req.body);
    if (!validSig) {
      await pool.query(`INSERT INTO webhook_events(provider, event_id, event_type, signature_valid, payload, status, error_message) VALUES ('SANDBOX_PAY',$1,$2,FALSE,$3,'REJECTED','Invalid HMAC signature') ON CONFLICT (event_id) DO NOTHING`, [parsed.eventId, parsed.eventType, JSON.stringify(parsed)]).catch(() => {});
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook HMAC signature verification failed.');
    }
    const existing = await pool.query('SELECT id FROM webhook_events WHERE event_id = $1', [parsed.eventId]);
    if (existing.rowCount && existing.rowCount > 0) { res.json({ data: { deduplicated: true, eventId: parsed.eventId } }); return; }
    await withTransaction(async (client) => {
      await client.query(`INSERT INTO webhook_events(provider, event_id, event_type, signature_valid, payload, status, processed_at) VALUES ('SANDBOX_PAY',$1,$2,TRUE,$3,'PROCESSED',NOW())`, [parsed.eventId, parsed.eventType, JSON.stringify(parsed)]);
      const payRes = await client.query('SELECT * FROM payments WHERE provider_reference = $1 FOR UPDATE', [parsed.providerReference]);
      if (payRes.rowCount && Math.abs(Number(payRes.rows[0].expected_amount) - parsed.amount) > 0.01) {
        await client.query(`UPDATE payments SET status = 'MISMATCH_FLAGGED', mismatch_reason = $1, updated_at = NOW() WHERE id = $2`, [`Webhook amount (${parsed.amount}) != expected (${payRes.rows[0].expected_amount})`, payRes.rows[0].id]);
      }
    });
    res.json({ data: { processed: true, eventId: parsed.eventId } });
  } catch (err) { next(err); }
});

rentRouter.get('/deposits', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `l.owner_id = $${params.length}`; }
    else if (req.user!.role === 'ACTIVE_TENANT' || req.user!.role === 'PROSPECTIVE_TENANT') { params.push(req.user!.id); where = `d.tenant_id = $${params.length}`; }
    const rows = await pool.query(`SELECT d.*, u.unit_code, p.name AS property_name, t.full_name AS tenant_name FROM deposits d JOIN leases l ON l.id = d.lease_id JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id JOIN users t ON t.id = d.tenant_id WHERE ${where} ORDER BY d.updated_at DESC`, params);
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

rentRouter.post('/deposits/:leaseId/settle', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({ deductionsAmount: z.number().nonnegative(), deductionNotes: z.string().max(1000).optional() }).parse(req.body);
    const depRes = await pool.query('SELECT d.*, l.owner_id FROM deposits d JOIN leases l ON l.id = d.lease_id WHERE d.lease_id = $1', [req.params.leaseId]);
    if (!depRes.rowCount) throw new AppError(404, 'DEPOSIT_NOT_FOUND', 'Deposit ledger not found.');
    const dep = depRes.rows[0];
    if (req.user!.role === 'OWNER' && dep.owner_id !== req.user!.id) throw new AppError(403, 'FORBIDDEN', 'Only the owning landlord can settle this deposit.');
    const calc = calculateDepositSettlement(Number(dep.held_amount), body.deductionsAmount);
    if (!calc.valid) throw new AppError(400, 'INVALID_SETTLEMENT', calc.error || 'Invalid settlement.');
    const updated = await pool.query(`UPDATE deposits SET deductions_amount = $1, refunded_amount = $2, deduction_notes = $3, status = $4, updated_at = NOW() WHERE id = $5 RETURNING *`, [body.deductionsAmount, calc.refundableAmount, body.deductionNotes || null, calc.status, dep.id]);
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'DEPOSIT_SETTLED', entityType: 'DEPOSIT', entityId: dep.id, requestId: req.requestId, metadata: { deductions: body.deductionsAmount, refunded: calc.refundableAmount } });
    res.json({ data: updated.rows[0] });
  } catch (err) { next(err); }
});
