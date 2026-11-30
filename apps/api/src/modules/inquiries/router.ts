import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { authenticate, optionalAuth, requireRoles } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { enqueueJobSafe } from '../../jobs/queue';

export const inquiriesRouter = Router();

inquiriesRouter.post('/', optionalAuth, async (req, res, next) => {
  try {
    const body = z.object({
      listingId: z.string().uuid(), prospectName: z.string().min(2).max(120), prospectEmail: z.string().email(),
      prospectPhone: z.string().max(30).optional(), message: z.string().min(5).max(1500),
      desiredMoveIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
    }).parse(req.body);
    const lst = await pool.query('SELECT id, broker_id, title FROM listings WHERE id = $1', [body.listingId]);
    if (!lst.rowCount) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    const result = await pool.query(
      `INSERT INTO inquiries(listing_id, prospect_id, prospect_name, prospect_email, prospect_phone, message, desired_move_in, assigned_broker_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [body.listingId, req.user?.id || null, body.prospectName, body.prospectEmail.toLowerCase(), body.prospectPhone || null, body.message, body.desiredMoveIn || null, lst.rows[0].broker_id]
    );
    await enqueueJobSafe('send_notification', { to: body.prospectEmail, subject: `Inquiry received: ${lst.rows[0].title}`, body: `Thank you ${body.prospectName}. A PropertySphere broker has received your inquiry.` });
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});

inquiriesRouter.get('/', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'BROKER') { params.push(req.user!.id); where = `(i.assigned_broker_id = $${params.length} OR i.assigned_broker_id IS NULL)`; }
    else if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `p.owner_id = $${params.length}`; }
    else if (req.user!.role === 'PROSPECTIVE_TENANT' || req.user!.role === 'ACTIVE_TENANT') { params.push(req.user!.id); where = `i.prospect_id = $${params.length}`; }
    const rows = await pool.query(`SELECT i.*, l.title AS listing_title, p.name AS property_name, u.unit_code FROM inquiries i JOIN listings l ON l.id = i.listing_id JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id WHERE ${where} ORDER BY i.created_at DESC`, params);
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

inquiriesRouter.patch('/:id/status', authenticate, requireRoles('BROKER','OWNER','ADMIN'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['NEW','CONTACTED','VISIT_SCHEDULED','CONVERTED','CLOSED']) }).parse(req.body);
    const updated = await pool.query('UPDATE inquiries SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [status, req.params.id]);
    if (!updated.rowCount) throw new AppError(404, 'INQUIRY_NOT_FOUND', 'Inquiry not found.');
    res.json({ data: updated.rows[0] });
  } catch (err) { next(err); }
});

inquiriesRouter.post('/visits', authenticate, async (req, res, next) => {
  try {
    const body = z.object({ listingId: z.string().uuid(), inquiryId: z.string().uuid().optional(), scheduledStart: z.string().datetime(), scheduledEnd: z.string().datetime(), notes: z.string().max(1000).optional() }).parse(req.body);
    if (new Date(body.scheduledEnd) <= new Date(body.scheduledStart)) throw new AppError(400, 'INVALID_TIME_RANGE', 'Visit end time must be after start time.');
    const lst = await pool.query('SELECT id, broker_id FROM listings WHERE id = $1', [body.listingId]);
    if (!lst.rowCount) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    const conflict = await pool.query(`SELECT id FROM site_visits WHERE listing_id = $1 AND status = 'SCHEDULED' AND tstzrange(scheduled_start, scheduled_end) && tstzrange($2::timestamptz, $3::timestamptz)`, [body.listingId, body.scheduledStart, body.scheduledEnd]);
    if (conflict.rowCount && conflict.rowCount > 0) throw new AppError(409, 'VISIT_SLOT_CONFLICT', 'This viewing slot overlaps with an already scheduled visit.');
    const result = await pool.query(
      `INSERT INTO site_visits(listing_id, inquiry_id, prospect_id, broker_id, scheduled_start, scheduled_end, notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [body.listingId, body.inquiryId || null, req.user!.role === 'BROKER' ? null : req.user!.id, req.user!.role === 'BROKER' ? req.user!.id : lst.rows[0].broker_id, body.scheduledStart, body.scheduledEnd, body.notes || null]
    );
    if (body.inquiryId) await pool.query("UPDATE inquiries SET status = 'VISIT_SCHEDULED', updated_at = NOW() WHERE id = $1", [body.inquiryId]);
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});

inquiriesRouter.get('/visits', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'BROKER') { params.push(req.user!.id); where = `v.broker_id = $${params.length}`; }
    else if (req.user!.role === 'PROSPECTIVE_TENANT' || req.user!.role === 'ACTIVE_TENANT') { params.push(req.user!.id); where = `v.prospect_id = $${params.length}`; }
    else if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `p.owner_id = $${params.length}`; }
    const rows = await pool.query(`SELECT v.*, l.title AS listing_title, p.name AS property_name, u.unit_code FROM site_visits v JOIN listings l ON l.id = v.listing_id JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id WHERE ${where} ORDER BY v.scheduled_start ASC`, params);
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});
