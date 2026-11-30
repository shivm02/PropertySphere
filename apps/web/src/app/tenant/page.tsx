'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiClientError, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

export default function TenantPortalPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  const rentQ = useQuery({ queryKey: ['tenant-rent', user?.id], enabled: Boolean(user), queryFn: () => apiFetch<{ data: any[] }>('/rent/schedules') });
  const depositsQ = useQuery({ queryKey: ['tenant-deposits', user?.id], enabled: Boolean(user), queryFn: () => apiFetch<{ data: any[] }>('/rent/deposits') });
  const docsQ = useQuery({ queryKey: ['tenant-docs', user?.id], enabled: Boolean(user), queryFn: () => apiFetch<{ data: any[] }>('/documents') });

  async function payRent(sched: any) {
    setMsg(null);
    const remaining = Number(sched.amount_due) - Number(sched.amount_paid);
    try {
      await apiFetch('/rent/payments', { method: 'POST', idempotencyKey: `rent-pay-${sched.id}-${remaining}`, body: JSON.stringify({ leaseId: sched.lease_id, rentScheduleId: sched.id, paymentType: 'RENT', amount: remaining }) });
      setMsg(`Sandbox rent payment of ${formatINR(remaining)} settled with idempotency protection.`);
      qc.invalidateQueries({ queryKey: ['tenant-rent'] });
    } catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Payment failed'); }
  }

  async function openDocument(docId: string) {
    setMsg(null); setSignedUrl(null);
    try {
      const res = await apiFetch<{ data: { url: string; expiresAt: string } }>(`/documents/${docId}/access-url`);
      setSignedUrl(res.data.url);
      setMsg(`Issued short-lived user-bound presigned URL (expires ${new Date(res.data.expiresAt).toLocaleTimeString()}).`);
    } catch (err) { setMsg(err instanceof ApiClientError ? err.message : 'Access denied'); }
  }

  if (!user) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Tenant Residency Portal</h1><p className="mt-2 text-sm text-ink-muted">Sign in as Active Tenant (Karthik Iyer) to inspect rent schedules, deposits, and documents.</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In as Active Tenant</Link></div>);

  return (
    <div className="space-y-6">
      <div className="border-b border-stoneLine pb-4"><p className="font-mono text-xs uppercase tracking-widest text-pine">Residency &amp; Ledger</p><h1 className="mt-1 font-serif text-3xl text-ink">Tenant Portal — {user.fullName}</h1></div>
      {msg && <div className="editorial-card border-pine/30 bg-pine-tint p-3 text-xs text-pine"><div>{msg}</div>{signedUrl && <div className="mt-1 font-mono text-[11px] break-all underline"><a href={signedUrl} target="_blank" rel="noreferrer">{signedUrl}</a></div>}</div>}
      <div className="editorial-card overflow-hidden">
        <div className="border-b border-stoneLine bg-[#FAF8F4] px-5 py-3 font-serif text-lg text-ink">Monthly Rent Schedule (Sandbox Checkout)</div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-stoneLine font-mono text-[11px] uppercase text-ink-muted"><tr><th className="px-5 py-2.5">Due Date</th><th className="px-5 py-2.5">Unit</th><th className="px-5 py-2.5 text-right">Due</th><th className="px-5 py-2.5 text-right">Paid</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5 text-right">Action</th></tr></thead><tbody className="divide-y divide-stoneLine/60 tabular-nums">{(rentQ.data?.data || []).map((s) => { const rem = Number(s.amount_due) - Number(s.amount_paid); return (<tr key={s.id}><td className="px-5 py-3 font-mono text-xs">{String(s.due_date).slice(0, 10)}</td><td className="px-5 py-3">{s.property_name} ({s.unit_code})</td><td className="px-5 py-3 text-right font-mono">{formatINR(s.amount_due)}</td><td className="px-5 py-3 text-right font-mono">{formatINR(s.amount_paid)}</td><td className="px-5 py-3"><StatusBadge status={s.status} /></td><td className="px-5 py-3 text-right">{rem > 0 ? <button type="button" onClick={() => payRent(s)} className="btn-pine px-3 py-1 text-xs">Pay {formatINR(rem)}</button> : <span className="font-mono text-xs text-ink-muted">Settled</span>}</td></tr>); })}</tbody></table></div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="editorial-card p-5">
          <h2 className="font-serif text-lg text-ink">Security Deposit Ledger</h2>
          <div className="mt-3 space-y-3">{(depositsQ.data?.data || []).map((d) => (<div key={d.id} className="rounded border border-stoneLine bg-paper p-3 text-xs"><div className="flex items-center justify-between"><span className="font-medium text-ink">{d.property_name} ({d.unit_code})</span><StatusBadge status={d.status} /></div><div className="mt-2 grid grid-cols-3 font-mono tabular-nums"><div>Required: {formatINR(d.required_amount)}</div><div>Held: {formatINR(d.held_amount)}</div><div>Refunded: {formatINR(d.refunded_amount)}</div></div></div>))}</div>
        </div>
        <div className="editorial-card p-5">
          <h2 className="font-serif text-lg text-ink">Confidential Documents Vault</h2>
          <div className="mt-3 space-y-2">{(docsQ.data?.data || []).map((doc) => (<div key={doc.id} className="flex items-center justify-between rounded border border-stoneLine p-3 text-xs"><div><div className="font-medium text-ink">{doc.file_name}</div><div className="font-mono text-[10px] text-ink-muted">{doc.document_type}</div></div><button type="button" onClick={() => openDocument(doc.id)} className="btn-outline text-xs">Generate Signed Link</button></div>))}</div>
        </div>
      </div>
    </div>
  );
}
