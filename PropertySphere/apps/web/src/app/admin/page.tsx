'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { KpiMetric } from '@/components/KpiMetric';

export default function AdminIncidentOpsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const canView = user && ['ADMIN','OWNER'].includes(user.role);
  const diagQ = useQuery({ queryKey: ['incident-diagnostics', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any }>('/incidents/diagnostics') });

  async function reconcileAvailability() {
    setMsg(null);
    try { const res = await apiFetch<{ data: any }>('/incidents/reconcile-availability', { method: 'POST' }); setMsg(`Availability reconciled: ${res.data.markedOccupied.length} occupied, ${res.data.markedAvailable.length} released.`); qc.invalidateQueries({ queryKey: ['incident-diagnostics'] }); }
    catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Reconciliation failed'); }
  }
  async function retryJob(id: string) {
    try { await apiFetch(`/incidents/failed-jobs/${id}/retry`, { method: 'POST' }); setMsg('Failed job re-enqueued.'); qc.invalidateQueries({ queryKey: ['incident-diagnostics'] }); }
    catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Retry failed'); }
  }

  if (!canView) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Operations &amp; Incident Response Console</h1><p className="mt-2 text-sm text-ink-muted">Sign in as Administrator (Priya Subramanian).</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In as Admin</Link></div>);
  const d = diagQ.data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stoneLine pb-4">
        <div><p className="font-mono text-xs uppercase tracking-widest text-pine">Assessment 15 • Incident Simulation &amp; Audit</p><h1 className="mt-1 font-serif text-3xl text-ink">Reliability &amp; Security Diagnostics</h1></div>
        {user.role === 'ADMIN' && <button type="button" onClick={reconcileAvailability} className="btn-pine">Run Transactional Availability Reconcile</button>}
      </div>
      {msg && <div className="editorial-card border-pine/30 bg-pine-tint p-3 text-xs text-pine">{msg}</div>}
      {d && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <KpiMetric label="Availability Drift" value={String(d.availabilityDrift.length)} subtext="Unit status vs active lease mismatch" />
            <KpiMetric label="Payment Mismatches" value={String(d.paymentMismatches.length)} subtext="Flagged variances" />
            <KpiMetric label="Blocked Doc Access" value={String(d.documentAccessDeniedEvents.length)} subtext="Server-side IDOR denials" />
            <KpiMetric label="Failed DLQ Jobs" value={String(d.failedJobs.length)} subtext="Recoverable async jobs" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="editorial-card p-5">
              <h2 className="font-serif text-lg text-ink">Failed Background Jobs (DLQ)</h2>
              {d.failedJobs.length === 0 ? <p className="mt-2 text-xs text-ink-muted">No failed jobs in dead-letter storage.</p> : (
                <div className="mt-3 space-y-2">{d.failedJobs.map((j: any) => (<div key={j.id} className="flex items-center justify-between rounded border border-stoneLine p-3 text-xs"><div><div className="font-mono font-medium">{j.job_name} ({j.status})</div><div className="text-copper">{j.error_message}</div></div>{user.role === 'ADMIN' && j.status === 'FAILED' && <button type="button" onClick={() => retryJob(j.id)} className="btn-outline text-xs">Retry</button>}</div>))}</div>
              )}
            </div>
            <div className="editorial-card p-5">
              <h2 className="font-serif text-lg text-ink">Recent Security &amp; Lifecycle Audit Trail</h2>
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{d.recentAudits.map((a: any) => (<div key={a.id} className="border-b border-stoneLine/60 pb-2 text-xs"><div className="flex justify-between font-mono"><span className="font-medium text-pine">{a.action}</span><span className="text-ink-muted">{new Date(a.created_at).toLocaleTimeString()}</span></div><div className="text-ink-muted">Role: {a.actor_role || 'SYSTEM'} • Entity: {a.entity_type}</div></div>))}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
