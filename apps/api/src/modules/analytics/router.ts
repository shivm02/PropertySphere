import { Router } from 'express';
import { pool } from '../../db/pool';
import { env } from '../../config/env';
import { authenticate, requireRoles } from '../../middleware/auth';
import { fetchWithRetry } from '../integrations/service';

export const analyticsRouter = Router();

analyticsRouter.get('/portfolio', authenticate, requireRoles('OWNER','BROKER','FACILITY_MANAGER','ADMIN'), async (req, res, next) => {
  try {
    const ownerFilter = req.user!.role === 'OWNER' ? 'WHERE p.owner_id = $1' : '';
    const params = req.user!.role === 'OWNER' ? [req.user!.id] : [];
    const unitsRes = await pool.query(`SELECT u.id AS unit_id, u.property_id, p.neighborhood, u.status, u.monthly_rent, u.estimated_market_value, u.area_sqft FROM units u JOIN properties p ON p.id = u.property_id ${ownerFilter}`, params);
    const ledgerRes = await pool.query(`SELECT rs.id AS schedule_id, l.unit_id, rs.amount_due AS due_amount, rs.amount_paid AS paid_amount, GREATEST(0, (CURRENT_DATE - rs.due_date))::int AS days_overdue, rs.status FROM rent_schedules rs JOIN leases l ON l.id = rs.lease_id JOIN units u ON u.id = l.unit_id JOIN properties p ON p.id = u.property_id ${ownerFilter}`, params);
    const maintRes = await pool.query(`SELECT m.id AS request_id, m.property_id, m.unit_id, m.category, GREATEST(m.actual_cost, m.estimated_cost) AS cost, m.status FROM maintenance_requests m JOIN properties p ON p.id = m.property_id ${ownerFilter}`, params);

    const payload = {
      portfolio_name: req.user!.role === 'OWNER' ? `${req.user!.fullName} Portfolio` : 'PropertySphere Executive Portfolio',
      units: unitsRes.rows.map((u) => ({ unit_id: u.unit_id, property_id: u.property_id, neighborhood: u.neighborhood, status: u.status, monthly_rent: Number(u.monthly_rent), estimated_market_value: u.estimated_market_value ? Number(u.estimated_market_value) : null, area_sqft: Number(u.area_sqft) })),
      rent_ledger: ledgerRes.rows.map((r) => ({ schedule_id: r.schedule_id, unit_id: r.unit_id, due_amount: Number(r.due_amount), paid_amount: Number(r.paid_amount), days_overdue: Number(r.days_overdue), status: r.status })),
      maintenance_records: maintRes.rows.map((m) => ({ request_id: m.request_id, property_id: m.property_id, unit_id: m.unit_id, category: m.category, cost: Number(m.cost), status: m.status }))
    };
    try {
      const pyRes = await fetchWithRetry(`${env.ANALYTICS_SERVICE_URL}/v1/analytics/portfolio`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-request-id': req.requestId }, body: JSON.stringify(payload), timeoutMs: 4000, retries: 1 });
      if (pyRes.ok) { res.json({ data: await pyRes.json(), source: 'fastapi-analytics' }); return; }
    } catch { /* fallback */ }
    const totalUnits = payload.units.length;
    const occupiedUnits = payload.units.filter((u) => u.status === 'OCCUPIED').length;
    res.json({ data: { portfolio_name: payload.portfolio_name, total_units: totalUnits, occupied_units: occupiedUnits, occupancy_rate_pct: totalUnits ? Number(((occupiedUnits / totalUnits) * 100).toFixed(2)) : 0, degradedFallback: true }, source: 'api-fallback' });
  } catch (err) { next(err); }
});
