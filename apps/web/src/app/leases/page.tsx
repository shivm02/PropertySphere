'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiClientError, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

export default function LeasesDashboardPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const leasesQ = useQuery({ queryKey: ['leases-list', user?.id], enabled: Boolean(user), queryFn: () => apiFetch<{ data: any[] }>('/leases') });
  const appsQ = useQuery({ queryKey: ['approved-apps', user?.id], enabled: Boolean(user && ['OWNER','ADMIN'].includes(user.role)), queryFn: () => apiFetch<{ data: any[] }>('/applications') });

  async function draftFromApp(app: any) {
    setFeedback(null);
    const start = String(app.desired_start_date).slice(0, 10);
    const endDate = new Date(`${start}T00:00:00Z`); endDate.setUTCMonth(endDate.getUTCMonth() + Number(app.lease_term_months));
    try {
      await apiFetch('/leases', { method: 'POST', body: JSON.stringify({ applicationId: app.id, unitId: app.unit_id, tenantId: app.applicant_id, startDate: start, endDate: endDate.toISOString().slice(0, 10), monthlyRent: Number(app.monthly_rent), securityDeposit: Number(app.security_deposit) }) });
      setFeedback({ ok: true, text: 'Draft lease created. Send sandbox e-signature envelope next.' });
      qc.invalidateQueries({ queryKey: ['leases-list'] }); qc.invalidateQueries({ queryKey: ['approved-apps'] });
    } catch (err) { setFeedback({ ok: false, text: err instanceof ApiClientError ? err.message : 'Failed to draft lease' }); }
  }

  async function runAction(path: string, body: Record<string, unknown>, okText: string) {
    setFeedback(null);
    try { await apiFetch(path, { method: 'POST', body: JSON.stringify(body) }); setFeedback({ ok: true, text: okText }); qc.invalidateQueries({ queryKey: ['leases-list'] }); }
    catch (err) { setFeedback({ ok: false, text: err instanceof ApiClientError ? err.message : 'Action failed' }); }
  }

  if (!user) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Lease Lifecycle Engine</h1><p className="mt-2 text-sm text-ink-muted">Sign in to manage leases, non-binding sandbox e-signatures, and renewals.</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In</Link></div>);
  const approvedApps = (appsQ.data?.data || []).filter((a) => a.status === 'APPROVED');

  return (
    <div className="space-y-6">
      <div className="border-b border-stoneLine pb-4">
        <p className="font-mono text-xs uppercase tracking-widest text-pine">Assessment 07 • Rental Lifecycle &amp; Overlap Protection</p>
        <h1 className="mt-1 font-serif text-3xl text-ink">Lease Governance Dashboard</h1>
        <p className="mt-2 max-w-3xl text-xs text-ink-muted">PostgreSQL <code className="font-mono">EXCLUDE USING gist</code> + row-level <code className="font-mono">FOR UPDATE</code> guarantees zero overlapping active leases. E-signatures run in a watermarked non-binding sandbox.</p>
      </div>
      {feedback && <div className={`editorial-card p-3 text-xs ${feedback.ok ? 'border-pine/30 bg-pine-tint text-pine' : 'border-copper/30 bg-copper-tint text-copper'}`}>{feedback.text}</div>}
      {approvedApps.length > 0 && (
        <div className="editorial-card p-5">
          <h2 className="font-serif text-lg text-ink">Approved Applications Ready for Lease Draft</h2>
          <div className="mt-3 space-y-2">{approvedApps.map((a) => (<div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-stoneLine bg-paper p-3 text-xs"><div><strong>{a.applicant_name}</strong> — {a.property_name} ({a.unit_code}) • {formatINR(a.monthly_rent)}/mo</div><button type="button" onClick={() => draftFromApp(a)} className="btn-pine text-xs">Draft Lease Agreement</button></div>))}</div>
        </div>
      )}
      <div className="space-y-4">
        {(leasesQ.data?.data || []).map((l) => (
          <div key={l.id} className="editorial-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2"><h2 className="font-serif text-xl text-ink">{l.property_name} — Unit {l.unit_code}</h2><StatusBadge status={l.status} /><StatusBadge status={l.esign_status} /></div>
                <div className="mt-1 font-mono text-xs text-ink-muted tabular-nums">Tenant: {l.tenant_name} • Owner: {l.owner_name} • Term: {String(l.start_date).slice(0, 10)} to {String(l.end_date).slice(0, 10)}</div>
              </div>
              <div className="text-right tabular-nums"><div className="font-serif text-xl text-ink">{formatINR(l.monthly_rent)}/mo</div><div className="font-mono text-xs text-ink-muted">Deposit: {formatINR(l.security_deposit)} ({l.deposit_verified ? 'Verified' : 'Pending'})</div></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-stoneLine pt-3">
              {l.status === 'DRAFT' && ['OWNER','ADMIN'].includes(user.role) && <button type="button" onClick={() => runAction(`/leases/${l.id}/send-esign`, {}, 'Non-binding sandbox e-signature envelope sent.')} className="btn-outline text-xs">1. Send Sandbox E-Sign</button>}
              {l.esign_status === 'SENT_SANDBOX' && <button type="button" onClick={() => runAction(`/leases/${l.id}/sign-sandbox`, {}, 'Sandbox non-binding signature completed.')} className="btn-outline text-xs">2. Sign (Sandbox Non-Binding)</button>}
              {!l.deposit_verified && l.status !== 'ACTIVE' && <button type="button" onClick={() => runAction('/rent/payments', { leaseId: l.id, paymentType: 'DEPOSIT', amount: Number(l.security_deposit) }, 'Sandbox security deposit verified.')} className="btn-outline text-xs">3. Verify Sandbox Deposit</button>}
              {l.status === 'PENDING_SIGNATURE' && ['OWNER','ADMIN'].includes(user.role) && <button type="button" onClick={() => runAction(`/leases/${l.id}/activate`, {}, 'Lease activated atomically and rent schedules generated!')} className="btn-pine text-xs">4. Activate Tenancy</button>}
              {l.status === 'ACTIVE' && ['OWNER','ADMIN'].includes(user.role) && <button type="button" onClick={() => { const ne = new Date(l.end_date); ne.setUTCFullYear(ne.getUTCFullYear() + 1); runAction(`/leases/${l.id}/renew`, { newEndDate: ne.toISOString().slice(0, 10), newMonthlyRent: Math.round(Number(l.monthly_rent) * 1.05) }, 'Renewal lease drafted with +5% rent.'); }} className="btn-outline text-xs">Draft 12-Month Renewal (+5%)</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
