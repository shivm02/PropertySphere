'use client';
import React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

export default function BrokerCrmPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canView = user && ['BROKER','OWNER','ADMIN'].includes(user.role);
  const inqQ = useQuery({ queryKey: ['broker-inquiries', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any[] }>('/inquiries') });
  const visitsQ = useQuery({ queryKey: ['broker-visits', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any[] }>('/inquiries/visits') });

  async function updateStatus(id: string, status: string) {
    await apiFetch(`/inquiries/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    qc.invalidateQueries({ queryKey: ['broker-inquiries'] });
  }

  if (!canView) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Broker CRM &amp; Viewing Desk</h1><p className="mt-2 text-sm text-ink-muted">Sign in as Broker (Vikram Menon) or Admin.</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In as Broker</Link></div>);

  return (
    <div className="space-y-6">
      <div className="border-b border-stoneLine pb-4"><p className="font-mono text-xs uppercase tracking-widest text-pine">Leasing Brokerage Operations</p><h1 className="mt-1 font-serif text-3xl text-ink">Broker CRM Pipeline</h1></div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="editorial-card overflow-hidden">
          <div className="border-b border-stoneLine bg-[#FAF8F4] px-5 py-3 font-serif text-lg text-ink">Active Inquiries ({inqQ.data?.data?.length || 0})</div>
          <div className="divide-y divide-stoneLine/60">
            {(inqQ.data?.data || []).map((i) => (
              <div key={i.id} className="p-4">
                <div className="flex items-center justify-between gap-2"><div className="font-medium text-ink">{i.prospect_name}</div><StatusBadge status={i.status} /></div>
                <div className="mt-0.5 font-mono text-xs text-ink-muted">{i.property_name} ({i.unit_code}) • {i.prospect_email}</div>
                <p className="mt-2 text-xs text-ink">{i.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">{['CONTACTED','VISIT_SCHEDULED','CONVERTED','CLOSED'].map((st) => <button key={st} type="button" onClick={() => updateStatus(i.id, st)} className="btn-outline px-2 py-1 text-[11px]">Mark {st.replace(/_/g, ' ')}</button>)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="editorial-card overflow-hidden">
          <div className="border-b border-stoneLine bg-[#FAF8F4] px-5 py-3 font-serif text-lg text-ink">Scheduled Site Visits ({visitsQ.data?.data?.length || 0})</div>
          <div className="divide-y divide-stoneLine/60">
            {(visitsQ.data?.data || []).map((v) => (
              <div key={v.id} className="p-4">
                <div className="flex items-center justify-between"><span className="font-medium text-ink">{v.property_name} ({v.unit_code})</span><StatusBadge status={v.status} /></div>
                <div className="mt-1 font-mono text-xs text-pine">{new Date(v.scheduled_start).toUTCString()}</div>
                {v.notes && <p className="mt-1 text-xs text-ink-muted">{v.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
