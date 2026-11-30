import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { authenticate, requireRoles } from '../../middleware/auth';
import { canManageProperty } from '../../middleware/authorize';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../audit';

export const propertiesRouter = Router();

const createPropertySchema = z.object({
  name: z.string().min(3).max(160), propertyType: z.enum(['APARTMENT','VILLA','TOWNHOUSE','STUDIO','COMMERCIAL']),
  addressLine1: z.string().min(4).max(200), neighborhood: z.string().min(2).max(100),
  city: z.string().default('Bengaluru'), state: z.string().default('Karnataka'), postalCode: z.string().min(4).max(16),
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
  yearBuilt: z.number().int().min(1850).max(2100).optional(), description: z.string().min(10).max(2000),
  amenities: z.array(z.string()).default([])
});

const createUnitSchema = z.object({
  unitCode: z.string().min(1).max(40), floorNumber: z.number().int().default(1),
  bedrooms: z.number().int().min(0), bathrooms: z.number().min(0), areaSqft: z.number().positive(),
  monthlyRent: z.number().nonnegative(), securityDeposit: z.number().nonnegative(),
  estimatedMarketValue: z.number().positive().optional(), furnishing: z.enum(['UNFURNISHED','SEMI_FURNISHED','FURNISHED']).default('SEMI_FURNISHED')
});

propertiesRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;
    let where = '1=1';
    const params: unknown[] = [];
    if (req.user!.role === 'OWNER') { params.push(req.user!.id); where = `p.owner_id = $${params.length}`; }
    else if (req.user!.role === 'BROKER') { params.push(req.user!.id); where = `(p.broker_id = $${params.length} OR p.broker_id IS NULL)`; }
    else if (req.user!.role === 'FACILITY_MANAGER') { params.push(req.user!.id); where = `p.facility_manager_id = $${params.length}`; }

    const rows = await pool.query(
      `SELECT p.*, u_owner.full_name AS owner_name,
        (SELECT COUNT(*)::int FROM units u WHERE u.property_id = p.id) AS total_units,
        (SELECT COUNT(*)::int FROM units u WHERE u.property_id = p.id AND u.status = 'OCCUPIED') AS occupied_units
       FROM properties p JOIN users u_owner ON u_owner.id = p.owner_id
       WHERE ${where} ORDER BY p.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    res.json({ data: rows.rows, meta: { page, limit, count: rows.rowCount } });
  } catch (err) { next(err); }
});

propertiesRouter.post('/', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const body = createPropertySchema.parse(req.body);
    const result = await pool.query(
      `INSERT INTO properties(owner_id, name, property_type, address_line1, neighborhood, city, state, postal_code, latitude, longitude, year_built, description, amenities)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [req.user!.id, body.name, body.propertyType, body.addressLine1, body.neighborhood, body.city, body.state, body.postalCode, body.latitude, body.longitude, body.yearBuilt || null, body.description, body.amenities]
    );
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'PROPERTY_CREATED', entityType: 'PROPERTY', entityId: result.rows[0].id, requestId: req.requestId });
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});

propertiesRouter.get('/:id/units', authenticate, async (req, res, next) => {
  try {
    const propRes = await pool.query('SELECT * FROM properties WHERE id = $1', [req.params.id]);
    if (!propRes.rowCount) throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found.');
    const units = await pool.query(
      `SELECT u.*, (SELECT l.id FROM leases l WHERE l.unit_id = u.id AND l.status = 'ACTIVE' LIMIT 1) AS active_lease_id
       FROM units u WHERE u.property_id = $1 ORDER BY u.unit_code ASC`, [req.params.id]
    );
    res.json({ data: units.rows });
  } catch (err) { next(err); }
});

propertiesRouter.post('/:id/units', authenticate, requireRoles('OWNER','ADMIN'), async (req, res, next) => {
  try {
    const body = createUnitSchema.parse(req.body);
    const propRes = await pool.query('SELECT * FROM properties WHERE id = $1', [req.params.id]);
    if (!propRes.rowCount) throw new AppError(404, 'PROPERTY_NOT_FOUND', 'Property not found.');
    if (!canManageProperty(req.user!, propRes.rows[0])) throw new AppError(403, 'FORBIDDEN', 'Only the owning landlord or administrator can add units.');
    const result = await pool.query(
      `INSERT INTO units(property_id, unit_code, floor_number, bedrooms, bathrooms, area_sqft, monthly_rent, security_deposit, estimated_market_value, furnishing)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.params.id, body.unitCode, body.floorNumber, body.bedrooms, body.bathrooms, body.areaSqft, body.monthlyRent, body.securityDeposit, body.estimatedMarketValue || null, body.furnishing]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});
