'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiClientError, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

export default function MaintenancePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ unitId: '33333333-3333-4333-8333-333333333302', title: '', description: '', category: 'PLUMBING', priority: 'MEDIUM' });
  const ticketsQ = useQuery({ queryKey: ['maintenance-tickets', user?.id], enabled: Boolean(user), queryFn: () => apiFetch<{ data: any[] }>('/maintenance') });

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try { await apiFetch('/maintenance', { method: 'POST', body: JSON.stringify(form) }); setForm({ ...form, title: '', description: '' }); setMsg('Maintenance work order logged.'); qc.invalidateQueries({ queryKey: ['maintenance-tickets'] }); }
    catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Unable to create ticket'); }
  }

  async function transition(id: string, status: string, actualCost?: number) {
    setMsg(null);
    try { await apiFetch(`/maintenance/${id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(actualCost !== undefined ? { actualCost } : {}) }) }); qc.invalidateQueries({ queryKey: ['maintenance-tickets'] }); }
    catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Update failed'); }
  }

  if (!user) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Facility &amp; Maintenance Operations</h1><p className="mt-2 text-sm text-ink-muted">Sign in to submit or resolve work orders.</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In</Link></div>);
  const canManage = ['OWNER','FACILITY_MANAGER','ADMIN'].includes(user.role);

  return (
    <div className="space-y-6">
      <div className="border-b border-stoneLine pb-4"><p className="font-mono text-xs uppercase tracking-widest text-pine">Facility Operations &amp; SLA Tracking</p><h1 className="mt-1 font-serif text-3xl text-ink">Maintenance Work Orders</h1></div>
      {msg && <div className="editorial-card border-pine/30 bg-pine-tint p-3 text-xs text-pine">{msg}</div>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {(ticketsQ.data?.data || []).map((t) => (
            <div key={t.id} className="editorial-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><h2 className="font-medium text-ink">{t.title}</h2><StatusBadge status={t.priority} /><StatusBadge status={t.status} /></div><span className="font-mono text-xs text-ink-muted">{t.category}</span></div>
              <p className="mt-1.5 text-xs text-ink-muted">{t.description}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stoneLine pt-2.5 text-xs text-ink-muted">
                <span className="font-mono">{t.property_name} ({t.unit_code}) • Cost: {formatINR(t.actual_cost || t.estimated_cost)}</span>
                {canManage && t.status !== 'CLOSED' && (
                  <div className="flex gap-2">
                    {['OPEN','ASSIGNED'].includes(t.status) && <button type="button" onClick={() => transition(t.id, 'IN_PROGRESS')} className="btn-outline px-2.5 py-1 text-xs">Start Work</button>}
                    {['ASSIGNED','IN_PROGRESS'].includes(t.status) && <button type="button" onClick={() => transition(t.id, 'RESOLVED', Number(t.estimated_cost) || 3500)} className="btn-pine px-2.5 py-1 text-xs">Mark Resolved</button>}
                    {t.status === 'RESOLVED' && <button type="button" onClick={() => transition(t.id, 'CLOSED')} className="btn-outline px-2.5 py-1 text-xs">Close</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <aside className="lg:col-span-4">
          <form onSubmit={submitTicket} className="editorial-card space-y-3 p-5">
            <h2 className="font-serif text-lg text-ink">Log Maintenance Issue</h2>
            <select className="editorial-input w-full" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })}><option value="33333333-3333-4333-8333-333333333302">Banyan Courtyard — BC-202</option><option value="33333333-3333-4333-8333-333333333301">Banyan Courtyard — BC-301</option><option value="33333333-3333-4333-8333-333333333303">Kaveri Terraces — KT-V04</option></select>
            <input className="editorial-input w-full" placeholder="Summary" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <div className="grid grid-cols-2 gap-2">
              <select className="editorial-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="PLUMBING">Plumbing</option><option value="ELECTRICAL">Electrical</option><option value="HVAC">HVAC</option><option value="APPLIANCE">Appliance</option><option value="STRUCTURAL">Structural</option><option value="SECURITY">Security</option></select>
              <select className="editorial-input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="EMERGENCY">Emergency</option></select>
            </div>
            <textarea rows={3} className="editorial-input w-full" placeholder="Describe the issue..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
            <button type="submit" className="btn-pine w-full">Submit Work Order</button>
          </form>
        </aside>
      </div>
    </div>
  );
}
