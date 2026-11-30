import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { withIdempotency } from '../../middleware/idempotency';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../audit';

export const applicationsRouter = Router();

applicationsRouter.post('/', authenticate, requireRoles('PROSPECTIVE_TENANT','ACTIVE_TENANT','ADMIN'), withIdempotency(), async (req, res, next) => {
  try {
    const body = z.object({
      listingId: z.string().uuid(), desiredStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      leaseTermMonths: z.number().int().min(1).max(60).default(12), monthlyIncome: z.number().nonnegative(),
      employerName: z.string().min(2).max(160), occupantsCount: z.number().int().min(1).max(12).default(1)
    }).parse(req.body);
    const lstRes = await pool.query('SELECT l.id, l.unit_id, l.broker_id, l.status AS listing_status FROM listings l WHERE l.id = $1', [body.listingId]);
    if (!lstRes.rowCount) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    const lst = lstRes.rows[0];
    if (lst.listing_status !== 'PUBLISHED') throw new AppError(409, 'LISTING_UNAVAILABLE', 'This listing is not currently accepting applications.');
    const result = await pool.query(
      `INSERT INTO applications(listing_id, unit_id, applicant_id, broker_id, desired_start_date, lease_term_months, monthly_income, employer_name, occupants_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [lst.id, lst.unit_id, req.user!.id, lst.broker_id, body.desiredStartDate, body.leaseTermMonths, body.monthlyIncome, body.employerName, body.occupantsCount]
    );
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'APPLICATION_SUBMITTED', entityType: 'APPLICATION', entityId: result.rows[0].id, requestId: req.requestId });
    res.status(201).json({ data: result.rows[0], notice: 'Application received. Tenancy is not confirmed until owner approval, sandbox e-signature, and deposit verification complete.' });
  } catch (err) { next(err); }
});

applicationsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'PROSPECTIVE_TENANT' || req.user!.role === 'ACTIVE_TENANT') { params.push(req.user!.id); where = `a.applicant_id = $${params.length}`; }
    else if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `p.owner_id = $${params.length}`; }
    else if (req.user!.role === 'BROKER') { params.push(req.user!.id); where = `(a.broker_id = $${params.length} OR p.broker_id = $${params.length})`; }
    const rows = await pool.query(
      `SELECT a.*, u.unit_code, u.monthly_rent, u.security_deposit, p.name AS property_name, l.title AS listing_title, usr.full_name AS applicant_name, usr.email AS applicant_email
       FROM applications a JOIN units u ON u.id = a.unit_id JOIN properties p ON p.id = u.property_id JOIN listings l ON l.id = a.listing_id JOIN users usr ON usr.id = a.applicant_id
       WHERE ${where} ORDER BY a.created_at DESC`, params
    );
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

applicationsRouter.patch('/:id/review', authenticate, requireRoles('OWNER','BROKER','ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({ decision: z.enum(['UNDER_REVIEW','APPROVED','REJECTED']), reviewNotes: z.string().max(1000).optional() }).parse(req.body);
    const appRes = await pool.query('SELECT a.*, p.owner_id FROM applications a JOIN units u ON u.id = a.unit_id JOIN properties p ON p.id = u.property_id WHERE a.id = $1', [req.params.id]);
    if (!appRes.rowCount) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    if (req.user!.role === 'OWNER' && appRes.rows[0].owner_id !== req.user!.id) throw new AppError(403, 'FORBIDDEN', 'Only the property owner can review applications for this unit.');
    if (body.decision === 'APPROVED' && req.user!.role === 'BROKER') throw new AppError(403, 'OWNER_APPROVAL_REQUIRED', 'Final approval requires Owner or Admin.');
    const updated = await pool.query(`UPDATE applications SET status = $1, review_notes = COALESCE($2, review_notes), reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW() WHERE id = $4 RETURNING *`, [body.decision, body.reviewNotes || null, req.user!.id, req.params.id]);
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: `APPLICATION_${body.decision}`, entityType: 'APPLICATION', entityId: String(req.params.id), requestId: req.requestId });
    res.json({ data: updated.rows[0] });
  } catch (err) { next(err); }
});
