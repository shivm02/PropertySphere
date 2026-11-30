export type LeaseStatus = 'DRAFT' | 'PENDING_SIGNATURE' | 'ACTIVE' | 'RENEWED' | 'TERMINATED' | 'EXPIRED' | 'CANCELLED';
export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'LEASE_CREATED';
export type MaintenanceStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export interface DateInterval { startDate: string; endDate: string; status: LeaseStatus; }

export function hasOverlappingActiveLease(candidateStart: string, candidateEnd: string, existingLeases: DateInterval[]): boolean {
  const cStart = new Date(candidateStart).getTime();
  const cEnd = new Date(candidateEnd).getTime();
  if (Number.isNaN(cStart) || Number.isNaN(cEnd) || cEnd <= cStart) throw new Error('Invalid lease date range');
  return existingLeases.some((l) => {
    if (l.status !== 'ACTIVE' && l.status !== 'PENDING_SIGNATURE') return false;
    const eStart = new Date(l.startDate).getTime();
    const eEnd = new Date(l.endDate).getTime();
    return cStart < eEnd && eStart < cEnd;
  });
}

export function validateLeaseActivationRequirements(input: {
  applicationStatus?: ApplicationStatus | null; esignStatus: string; depositVerified: boolean; currentLeaseStatus: LeaseStatus;
}): { ok: boolean; reason?: string } {
  if (input.currentLeaseStatus === 'ACTIVE') return { ok: false, reason: 'Lease is already active.' };
  if (input.currentLeaseStatus !== 'PENDING_SIGNATURE' && input.currentLeaseStatus !== 'DRAFT') return { ok: false, reason: `Lease in status ${input.currentLeaseStatus} cannot be activated.` };
  if (input.applicationStatus && !['APPROVED', 'LEASE_CREATED'].includes(input.applicationStatus)) return { ok: false, reason: 'Application must be approved before tenancy confirmation.' };
  if (input.esignStatus !== 'SIGNED_SANDBOX') return { ok: false, reason: 'Sandbox e-signature must be completed before lease activation.' };
  if (!input.depositVerified) return { ok: false, reason: 'Security deposit must be verified before tenancy confirmation.' };
  return { ok: true };
}

export interface GeneratedRentInstallment { periodStart: string; periodEnd: string; dueDate: string; amountDue: number; }

export function generateMonthlyRentSchedule(startDateStr: string, endDateStr: string, monthlyRent: number, dueDayOfMonth = 5): GeneratedRentInstallment[] {
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);
  if (end <= start) throw new Error('Lease end date must be after start date');
  if (monthlyRent <= 0) throw new Error('Monthly rent must be positive');

  const installments: GeneratedRentInstallment[] = [];
  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  while (cursor < end && installments.length < 60) {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const monthEnd = new Date(Date.UTC(year, month, daysInMonth));
    const periodEnd = monthEnd < end ? monthEnd : end;
    const coveredDays = Math.floor((periodEnd.getTime() - cursor.getTime()) / 86400000) + 1;
    const isFullMonth = cursor.getUTCDate() === 1 && periodEnd.getUTCDate() === daysInMonth;
    const amountDue = isFullMonth ? Number(monthlyRent.toFixed(2)) : Number(((monthlyRent / daysInMonth) * Math.min(coveredDays, daysInMonth)).toFixed(2));
    const dueDay = Math.min(Math.max(dueDayOfMonth, 1), daysInMonth);
    const dueDate = new Date(Date.UTC(year, month, Math.max(dueDay, cursor.getUTCDate())));
    installments.push({ periodStart: cursor.toISOString().slice(0, 10), periodEnd: periodEnd.toISOString().slice(0, 10), dueDate: dueDate.toISOString().slice(0, 10), amountDue });
    cursor = new Date(Date.UTC(year, month + 1, 1));
  }
  return installments;
}

export function calculateDepositSettlement(heldAmount: number, deductionsAmount: number): {
  valid: boolean; refundableAmount: number; status: 'REFUNDED' | 'PARTIALLY_REFUNDED' | 'FORFEITED'; error?: string;
} {
  if (deductionsAmount < 0 || heldAmount < 0) return { valid: false, refundableAmount: 0, status: 'FORFEITED', error: 'Amounts cannot be negative' };
  if (deductionsAmount > heldAmount) return { valid: false, refundableAmount: 0, status: 'FORFEITED', error: 'Deductions cannot exceed held security deposit' };
  const refundableAmount = Number((heldAmount - deductionsAmount).toFixed(2));
  const status = deductionsAmount === 0 ? 'REFUNDED' : refundableAmount === 0 ? 'FORFEITED' : 'PARTIALLY_REFUNDED';
  return { valid: true, refundableAmount, status };
}

const VALID_MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  ASSIGNED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: []
};
export function canTransitionMaintenance(from: MaintenanceStatus, to: MaintenanceStatus): boolean {
  return VALID_MAINTENANCE_TRANSITIONS[from]?.includes(to) ?? false;
}
