import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { env } from '../../config/env';
import { authenticate, optionalAuth, requireRoles } from '../../middleware/auth';
import { canManageProperty } from '../../middleware/authorize';
import { AppError } from '../../middleware/errorHandler';
import { fetchWithRetry, getMapMetadata } from '../integrations/service';

export const listingsRouter = Router();

const createListingSchema = z.object({
  unitId: z.string().uuid(), title: z.string().min(5).max(160), summary: z.string().min(10).max(1500),
  askingRent: z.number().nonnegative(), depositAmount: z.number().nonnegative(),
  availableFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), minLeaseMonths: z.number().int().min(1).max(60).default(11),
  status: z.enum(['DRAFT','PUBLISHED','PAUSED']).default('PUBLISHED'),
  architectureVariant: z.enum(['courtyard','villa','townhouse','loft','penthouse','studio']).default('courtyard')
});

listingsRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    // Validate coordinates before hitting DB
    if (req.query.lat !== undefined || req.query.lng !== undefined) {
      const checkLat = Number(req.query.lat);
      const checkLng = Number(req.query.lng);
      if (Number.isNaN(checkLat) || Number.isNaN(checkLng) || checkLat < -90 || checkLat > 90 || checkLng < -180 || checkLng > 180) {
        throw new AppError(400, 'INVALID_COORDINATES', 'Invalid latitude or longitude query parameters.');
      }
    }

    const q = (req.query.q as string | undefined)?.trim().toLowerCase();
    const neighborhood = (req.query.neighborhood as string | undefined)?.trim();
    const propertyType = (req.query.propertyType as string | undefined)?.trim();
    const minRent = req.query.minRent ? Number(req.query.minRent) : undefined;
    const maxRent = req.query.maxRent ? Number(req.query.maxRent) : undefined;
    const minBedrooms = req.query.minBedrooms ? Number(req.query.minBedrooms) : undefined;
    const includeAll = req.query.includeAll === 'true' && req.user && ['OWNER','BROKER','ADMIN'].includes(req.user.role);

    const rows = await pool.query(
      `SELECT l.*, u.unit_code, u.floor_number, u.bedrooms, u.bathrooms, u.area_sqft, u.furnishing, u.status AS unit_status,
        p.id AS property_id, p.name AS property_name, p.property_type, p.address_line1, p.neighborhood,
        p.city, p.state, p.postal_code, p.latitude, p.longitude, p.amenities, p.year_built,
        b.full_name AS broker_name, b.email AS broker_email
       FROM listings l JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id LEFT JOIN users b ON b.id = l.broker_id
       WHERE ($1::boolean = TRUE OR l.status = 'PUBLISHED') ORDER BY l.created_at DESC`, [Boolean(includeAll)]
    );

    let items = rows.rows;
    if (q) items = items.filter((r) => `${r.title} ${r.property_name} ${r.neighborhood} ${r.address_line1}`.toLowerCase().includes(q));
    if (neighborhood) items = items.filter((r) => r.neighborhood.toLowerCase().includes(neighborhood.toLowerCase()));
    if (propertyType && propertyType !== 'ALL') items = items.filter((r) => r.property_type === propertyType);
    if (minRent !== undefined && !Number.isNaN(minRent)) items = items.filter((r) => Number(r.asking_rent) >= minRent);
    if (maxRent !== undefined && !Number.isNaN(maxRent)) items = items.filter((r) => Number(r.asking_rent) <= maxRent);
    if (minBedrooms !== undefined && !Number.isNaN(minBedrooms)) items = items.filter((r) => Number(r.bedrooms) >= minBedrooms);

    if (req.query.lat && req.query.lng) {
      const centerLat = Number(req.query.lat);
      const centerLng = Number(req.query.lng);
      const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : 12;
      const sortBy = (req.query.sortBy as string) || 'distance';
      try {
        const geoRes = await fetchWithRetry(`${env.ANALYTICS_SERVICE_URL}/v1/geo/search`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-request-id': req.requestId },
          body: JSON.stringify({
            center_lat: centerLat, center_lng: centerLng, radius_km: radiusKm, min_rent: minRent, max_rent: maxRent,
            min_bedrooms: minBedrooms, property_type: propertyType && propertyType !== 'ALL' ? propertyType : null,
            neighborhood: neighborhood || null, sort_by: ['distance','rent_asc','rent_desc','value_score'].includes(sortBy) ? sortBy : 'distance',
            listings: items.map((r) => ({
              listing_id: r.id, property_id: r.property_id, unit_id: r.unit_id, title: r.title, neighborhood: r.neighborhood,
              city: r.city, property_type: r.property_type, bedrooms: Number(r.bedrooms), bathrooms: Number(r.bathrooms),
              area_sqft: Number(r.area_sqft), monthly_rent: Number(r.asking_rent), latitude: Number(r.latitude),
              longitude: Number(r.longitude), amenities: r.amenities || [], status: r.status
            }))
          })
        });
        if (geoRes.ok) {
          const geoJson = (await geoRes.json()) as { results: Array<{ listing_id: string; distance_km: number; value_score: number; rent_per_sqft: number }>; area_analytics: unknown[]; methodology: string };
          const byId = new Map(items.map((x) => [x.id, x]));
          const enriched = geoJson.results.map((g) => { const b = byId.get(g.listing_id); return b ? { ...b, distance_km: g.distance_km, value_score: g.value_score, rent_per_sqft: g.rent_per_sqft } : null; }).filter(Boolean);
          res.json({ data: enriched, meta: { total: enriched.length, geospatialEngine: 'fastapi', methodology: geoJson.methodology, areaAnalytics: geoJson.area_analytics } });
          return;
        }
      } catch { /* resilient fallback */ }
    }
    res.json({ data: items, meta: { total: items.length, geospatialEngine: 'sql-fallback' } });
  } catch (err) { next(err); }
});

listingsRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT l.*, u.unit_code, u.floor_number, u.bedrooms, u.bathrooms, u.area_sqft, u.furnishing, u.status AS unit_status, u.estimated_market_value,
        p.id AS property_id, p.owner_id, p.name AS property_name, p.property_type, p.address_line1, p.neighborhood,
        p.city, p.state, p.postal_code, p.latitude, p.longitude, p.amenities, p.description AS property_description, p.year_built,
        b.full_name AS broker_name, b.email AS broker_email, b.phone AS broker_phone
       FROM listings l JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id LEFT JOIN users b ON b.id = l.broker_id WHERE l.id = $1`, [req.params.id]
    );
    if (!result.rowCount) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    const listing = result.rows[0];
    const history = await pool.query('SELECT * FROM listing_history WHERE listing_id = $1 ORDER BY changed_at DESC LIMIT 20', [listing.id]);
    res.json({ data: { ...listing, map: getMapMetadata(Number(listing.latitude), Number(listing.longitude), listing.neighborhood), history: history.rows } });
  } catch (err) { next(err); }
});

listingsRouter.post('/', authenticate, requireRoles('OWNER','BROKER','ADMIN'), async (req, res, next) => {
  try {
    const body = createListingSchema.parse(req.body);
    const unitRes = await pool.query('SELECT u.*, p.owner_id, p.broker_id FROM units u JOIN properties p ON p.id = u.property_id WHERE u.id = $1', [body.unitId]);
    if (!unitRes.rowCount) throw new AppError(404, 'UNIT_NOT_FOUND', 'Unit not found.');
    const unit = unitRes.rows[0];
    if (req.user!.role === 'OWNER' && !canManageProperty(req.user!, unit)) throw new AppError(403, 'FORBIDDEN', 'You can only publish listings for properties you own.');
    const result = await pool.query(
      `INSERT INTO listings(unit_id, broker_id, title, summary, asking_rent, deposit_amount, available_from, min_lease_months, status, architecture_variant, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,CASE WHEN $9='PUBLISHED' THEN NOW() ELSE NULL END) RETURNING *`,
      [body.unitId, req.user!.role === 'BROKER' ? req.user!.id : unit.broker_id, body.title, body.summary, body.askingRent, body.depositAmount, body.availableFrom, body.minLeaseMonths, body.status, body.architectureVariant]
    );
    await pool.query(`INSERT INTO listing_history(listing_id, previous_status, new_status, new_rent, changed_by, reason) VALUES ($1,NULL,$2,$3,$4,'Listing created')`, [result.rows[0].id, body.status, body.askingRent, req.user!.id]);
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});
