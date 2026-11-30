import { describe, expect, it } from 'vitest';
import { calculateDepositSettlement, canTransitionMaintenance, generateMonthlyRentSchedule, hasOverlappingActiveLease, validateLeaseActivationRequirements } from '../modules/leases/lifecycle';
import { canAccessDocument, canAccessLease, canManageProperty } from '../middleware/authorize';
import { signPaymentWebhook, verifyPaymentWebhookSignature } from '../modules/integrations/service';

describe('Assessment 07 & 12: Rental Lifecycle, Overlap Invariant, Rent & Deposits', () => {
  it('blocks overlapping ACTIVE leases on the same unit', () => {
    const existing = [{ startDate: '2026-06-01', endDate: '2027-05-31', status: 'ACTIVE' as const }];
    expect(hasOverlappingActiveLease('2026-10-01', '2027-09-30', existing)).toBe(true);
    expect(hasOverlappingActiveLease('2027-05-31', '2028-05-30', existing)).toBe(false);
  });
  it('allows overlap against TERMINATED historical leases', () => {
    expect(hasOverlappingActiveLease('2026-10-01', '2027-09-30', [{ startDate: '2026-06-01', endDate: '2027-05-31', status: 'TERMINATED' as const }])).toBe(false);
  });
  it('enforces approval + sandbox sign + deposit verification before lease activation', () => {
    expect(validateLeaseActivationRequirements({ applicationStatus: 'SUBMITTED', esignStatus: 'SIGNED_SANDBOX', depositVerified: true, currentLeaseStatus: 'PENDING_SIGNATURE' }).ok).toBe(false);
    expect(validateLeaseActivationRequirements({ applicationStatus: 'APPROVED', esignStatus: 'SENT_SANDBOX', depositVerified: true, currentLeaseStatus: 'PENDING_SIGNATURE' }).ok).toBe(false);
    expect(validateLeaseActivationRequirements({ applicationStatus: 'APPROVED', esignStatus: 'SIGNED_SANDBOX', depositVerified: false, currentLeaseStatus: 'PENDING_SIGNATURE' }).ok).toBe(false);
    expect(validateLeaseActivationRequirements({ applicationStatus: 'APPROVED', esignStatus: 'SIGNED_SANDBOX', depositVerified: true, currentLeaseStatus: 'PENDING_SIGNATURE' }).ok).toBe(true);
  });
  it('generates prorated monthly rent schedule', () => {
    const s = generateMonthlyRentSchedule('2026-12-16', '2027-02-28', 62000, 5);
    expect(s.length).toBe(3);
    expect(s[0].amountDue).toBe(32000);
    expect(s[1].amountDue).toBe(62000);
  });
  it('calculates deposit settlement and rejects excess deductions', () => {
    expect(calculateDepositSettlement(200000, 0)).toEqual({ valid: true, refundableAmount: 200000, status: 'REFUNDED' });
    expect(calculateDepositSettlement(200000, 35000)).toEqual({ valid: true, refundableAmount: 165000, status: 'PARTIALLY_REFUNDED' });
    expect(calculateDepositSettlement(200000, 250000).valid).toBe(false);
  });
  it('enforces valid maintenance state transitions', () => {
    expect(canTransitionMaintenance('OPEN', 'ASSIGNED')).toBe(true);
    expect(canTransitionMaintenance('CLOSED', 'IN_PROGRESS')).toBe(false);
  });
});

describe('Assessment 04 & 08: Authorization Matrix & Webhook Security', () => {
  it('enforces owner/tenant/facility document authorization and blocks IDOR', () => {
    const doc = { owner_user_id: 'owner-1', lease_owner_id: 'owner-1', lease_tenant_id: 'tenant-1', property_owner_id: 'owner-1', property_facility_manager_id: 'fac-1', document_type: 'LEASE_AGREEMENT', is_confidential: true };
    expect(canAccessDocument({ id: 'owner-1', role: 'OWNER' }, doc)).toBe(true);
    expect(canAccessDocument({ id: 'tenant-1', role: 'ACTIVE_TENANT' }, doc)).toBe(true);
    expect(canAccessDocument({ id: 'tenant-2', role: 'ACTIVE_TENANT' }, doc)).toBe(false);
    expect(canAccessDocument({ id: 'owner-2', role: 'OWNER' }, doc)).toBe(false);
    expect(canAccessDocument({ id: 'fac-1', role: 'FACILITY_MANAGER' }, doc)).toBe(false);
    expect(canAccessDocument({ id: 'fac-1', role: 'FACILITY_MANAGER' }, { ...doc, document_type: 'INSPECTION_REPORT' })).toBe(true);
  });
  it('verifies property ownership and lease broker access boundaries', () => {
    expect(canManageProperty({ id: 'o1', role: 'OWNER' }, { owner_id: 'o1' })).toBe(true);
    expect(canManageProperty({ id: 'o2', role: 'OWNER' }, { owner_id: 'o1' })).toBe(false);
    expect(canAccessLease({ id: 'b1', role: 'BROKER' }, { owner_id: 'o1', tenant_id: 't1', broker_id: 'b1' })).toBe(true);
    expect(canAccessLease({ id: 'b2', role: 'BROKER' }, { owner_id: 'o1', tenant_id: 't1', broker_id: 'b1' })).toBe(false);
  });
  it('verifies HMAC payment webhook signatures securely', () => {
    const body = JSON.stringify({ eventId: 'evt_1', amount: 88000 });
    expect(verifyPaymentWebhookSignature(body, signPaymentWebhook(body))).toBe(true);
    expect(verifyPaymentWebhookSignature(body, 'deadbeef')).toBe(false);
  });
});
