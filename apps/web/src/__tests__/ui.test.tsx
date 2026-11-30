import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KpiMetric } from '@/components/KpiMetric';
import { StatusBadge } from '@/components/StatusBadge';
import { ArchitectureArtwork } from '@/components/ArchitectureArtwork';
import { applicationFormSchema, inquiryFormSchema } from '@/lib/schemas';
import { formatCompactINR } from '@/lib/api';

describe('Assessment 01: PropertySphere UI Components & Schemas', () => {
  it('renders KPI metric and status badge cleanly', () => {
    render(<div><KpiMetric label="Occupancy Rate" value="85.7%" subtext="6 of 7 units leased" /><StatusBadge status="PENDING_SIGNATURE" /></div>);
    expect(screen.getByText('Occupancy Rate')).toBeTruthy();
    expect(screen.getByText('PENDING SIGNATURE')).toBeTruthy();
  });
  it('renders bespoke architectural elevation artwork', () => {
    render(<ArchitectureArtwork variant="villa" neighborhood="Koramangala" unitCode="KT-V04" />);
    expect(screen.getByRole('img', { name: /Koramangala/i })).toBeTruthy();
  });
  it('validates inquiry and application forms', () => {
    expect(inquiryFormSchema.safeParse({ prospectName: 'A', prospectEmail: 'bad', message: 'hi' }).success).toBe(false);
    expect(inquiryFormSchema.safeParse({ prospectName: 'Ananya Rao', prospectEmail: 'ananya@example.com', message: 'Interested in viewing next Thursday.' }).success).toBe(true);
    expect(applicationFormSchema.safeParse({ desiredStartDate: 'bad', leaseTermMonths: 12, monthlyIncome: -10, employerName: 'Acme', occupantsCount: 1 }).success).toBe(false);
  });
  it('formats INR map pins compactly', () => {
    expect(formatCompactINR(68000)).toBe('Rs.68k');
    expect(formatCompactINR(155000)).toBe('Rs.1.55 L');
  });
});
