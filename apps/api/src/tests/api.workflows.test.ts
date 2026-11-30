import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../db/pool';
import { createApp } from '../app';
import { signAccessToken } from '../middleware/auth';

const app = createApp();

describe('Assessment 02, 04, 12, 15: HTTP API Contracts, Validation & Security Boundaries', () => {
  it('returns healthy status and correlation request ID on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeTruthy();
  });
  it('rejects unauthenticated access to protected endpoints safely', async () => {
    const res = await request(app).get('/api/v1/leases');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.body.stack).toBeUndefined();
  });
  it('enforces RBAC: rejects PROSPECTIVE_TENANT creating a property', async () => {
    const token = signAccessToken({ id: '11111111-1111-4111-8111-111111111104', email: 'prospect@propertysphere.local', role: 'PROSPECTIVE_TENANT', fullName: 'Ananya Rao' });
    const res = await request(app).post('/api/v1/properties').set('Authorization', `Bearer ${token}`).send({ name: 'Unauthorized Prop' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
  it('rejects invalid input payload with structured 400 VALIDATION_ERROR', async () => {
    const ownerToken = signAccessToken({ id: '11111111-1111-4111-8111-111111111101', email: 'owner@propertysphere.local', role: 'OWNER', fullName: 'Meera Nair' });
    const res = await request(app).post('/api/v1/properties').set('Authorization', `Bearer ${ownerToken}`).send({ name: 'X', latitude: 999 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
  it('rejects invalid coordinates on geospatial search before querying DB', async () => {
    const res = await request(app).get('/api/v1/listings?lat=999&lng=77.6');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_COORDINATES');
  });
  it('rejects invalid HMAC signature on payment webhook with 401', async () => {
    const res = await request(app).post('/api/v1/rent/webhooks/payment').set('x-propertysphere-signature', '0000000000000000').send({ eventId: 'evt_bad_sig_01', eventType: 'payment.settled', providerReference: 'pay_seed_1', amount: 88000 });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });
});

afterAll(async () => { await pool.end(); });
