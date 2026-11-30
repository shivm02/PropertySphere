import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { canUpdateMaintenance } from '../../middleware/authorize';
import { AppError } from '../../middleware/errorHandler';
import { canTransitionMaintenance, MaintenanceStatus } from '../leases/lifecycle';
import { recordAudit } from '../audit';

export const maintenanceRouter = Router();
const SLA_HOURS: Record<string, number> = { EMERGENCY: 4, HIGH: 24, MEDIUM: 48, LOW: 96 };

maintenanceRouter.get('/', authenticate, async (req, res, next) => {
  try {
    let where = '1=1'; const params: unknown[] = [];
    if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `p.owner_id = $${params.length}`; }
    else if (req.user!.role === 'ACTIVE_TENANT' || req.user!.role === 'PROSPECTIVE_TENANT') { params.push(req.user!.id); where = `m.reported_by = $${params.length}`; }
    else if (req.user!.role === 'FACILITY_MANAGER') { params.push(req.user!.id); where = `(m.assigned_to = $${params.length} OR p.facility_manager_id = $${params.length})`; }
    const rows = await pool.query(`SELECT m.*, p.name AS property_name, u.unit_code, rep.full_name AS reporter_name, asg.full_name AS assignee_name FROM maintenance_requests m JOIN properties p ON p.id = m.property_id JOIN units u ON u.id = m.unit_id JOIN users rep ON rep.id = m.reported_by LEFT JOIN users asg ON asg.id = m.assigned_to WHERE ${where} ORDER BY m.created_at DESC`, params);
    res.json({ data: rows.rows });
  } catch (err) { next(err); }
});

maintenanceRouter.post('/', authenticate, async (req, res, next) => {
  try {
    const body = z.object({ unitId: z.string().uuid(), title: z.string().min(4).max(160), description: z.string().min(8).max(2000), category: z.enum(['PLUMBING','ELECTRICAL','HVAC','APPLIANCE','STRUCTURAL','SECURITY','GENERAL']), priority: z.enum(['LOW','MEDIUM','HIGH','EMERGENCY']).default('MEDIUM') }).parse(req.body);
    const unitRes = await pool.query(`SELECT u.id, u.property_id, p.owner_id, p.facility_manager_id, (SELECT l.id FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE' AND l.tenant_id = $2 LIMIT 1) AS tenant_lease_id FROM units u JOIN properties p ON p.id = u.property_id WHERE u.id = $1`, [body.unitId, req.user!.id]);
    if (!unitRes.rowCount) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
    const unit = unitRes.rows[0];
    if (req.user!.role === 'ACTIVE_TENANT' && !unit.tenant_lease_id) throw new AppError(403, 'FORBIDDEN', 'Tenants can only file maintenance requests for their actively leased unit.');
    const result = await pool.query(
      `INSERT INTO maintenance_requests(property_id, unit_id, lease_id, reported_by, assigned_to, title, description, category, priority, status, sla_due_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CASE WHEN $5 IS NOT NULL THEN 'ASSIGNED' ELSE 'OPEN' END, NOW() + ($10 || ' hours')::interval) RETURNING *`,
      [unit.property_id, unit.id, unit.tenant_lease_id || null, req.user!.id, unit.facility_manager_id || null, body.title, body.description, body.category, body.priority, SLA_HOURS[body.priority] || 48]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});

maintenanceRouter.patch('/:id', authenticate, requireRoles('OWNER','FACILITY_MANAGER','ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({ status: z.enum(['OPEN','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED']).optional(), assignedTo: z.string().uuid().optional(), estimatedCost: z.number().nonnegative().optional(), actualCost: z.number().nonnegative().optional() }).parse(req.body);
    const existing = await pool.query('SELECT m.*, p.owner_id AS property_owner_id, p.facility_manager_id AS property_facility_manager_id FROM maintenance_requests m JOIN properties p ON p.id = m.property_id WHERE m.id = $1', [req.params.id]);
    if (!existing.rowCount) throw new AppError(404, 'MAINTENANCE_NOT_FOUND', 'Maintenance request not found.');
    const rec = existing.rows[0];
    if (!canUpdateMaintenance(req.user!, rec)) throw new AppError(403, 'FORBIDDEN', 'Not authorized to update this maintenance ticket.');
    if (body.status && body.status !== rec.status && !canTransitionMaintenance(rec.status as MaintenanceStatus, body.status)) throw new AppError(409, 'INVALID_TRANSITION', `Cannot transition from ${rec.status} to ${body.status}.`);
    const updated = await pool.query(
      `UPDATE maintenance_requests SET status = COALESCE($1, status), assigned_to = COALESCE($2, assigned_to), estimated_cost = COALESCE($3, estimated_cost), actual_cost = COALESCE($4, actual_cost), resolved_at = CASE WHEN $1 = 'RESOLVED' THEN NOW() ELSE resolved_at END, updated_at = NOW() WHERE id = $5 RETURNING *`,
      [body.status || null, body.assignedTo || null, body.estimatedCost ?? null, body.actualCost ?? null, req.params.id]
    );
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'MAINTENANCE_UPDATED', entityType: 'MAINTENANCE', entityId: String(req.params.id), requestId: req.requestId, metadata: body });
    res.json({ data: updated.rows[0] });
  } catch (err) { next(err); }
});
