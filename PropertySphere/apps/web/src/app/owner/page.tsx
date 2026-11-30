'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, ApiClientError, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { KpiMetric } from '@/components/KpiMetric';
import { StatusBadge } from '@/components/StatusBadge';

export default function OwnerPortalPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', propertyType: 'APARTMENT', addressLine1: '', neighborhood: 'Indiranagar', postalCode: '560038', latitude: '12.9760', longitude: '77.6420', description: '' });
  const canView = user && ['OWNER','ADMIN'].includes(user.role);

  const analyticsQ = useQuery({ queryKey: ['owner-analytics', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any }>('/analytics/portfolio') });
  const propsQ = useQuery({ queryKey: ['owner-properties', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any[] }>('/properties') });
  const appsQ = useQuery({ queryKey: ['owner-applications', user?.id], enabled: Boolean(canView), queryFn: () => apiFetch<{ data: any[] }>('/applications') });

  async function handleCreateProperty(e: React.FormEvent) {
    e.preventDefault(); setNotice(null);
    try {
      await apiFetch('/properties', { method: 'POST', body: JSON.stringify({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude), amenities: ['Covered Parking', '24x7 Security'] }) });
      setShowCreate(false); setNotice('New property added to portfolio.');
      qc.invalidateQueries({ queryKey: ['owner-properties'] }); qc.invalidateQueries({ queryKey: ['owner-analytics'] });
    } catch (err) { setNotice(err instanceof ApiClientError ? err.message : 'Failed to add property'); }
  }

  async function handleReview(appId: string, decision: 'APPROVED' | 'REJECTED') {
    setNotice(null);
    try { await apiFetch(`/applications/${appId}/review`, { method: 'PATCH', body: JSON.stringify({ decision }) }); setNotice(`Application marked ${decision}.`); qc.invalidateQueries({ queryKey: ['owner-applications'] }); }
    catch (err) { setNotice(err instanceof ApiClientError ? err.message : 'Review failed'); }
  }

  if (!canView) return (<div className="editorial-card p-8 text-center"><h1 className="font-serif text-2xl text-ink">Owner Asset Portal</h1><p className="mt-2 text-sm text-ink-muted">Sign in as Property Owner (Meera Nair) or Administrator.</p><Link href="/login" className="btn-pine mt-4 inline-block">Sign In as Owner</Link></div>);
  const an = analyticsQ.data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stoneLine pb-4">
        <div><p className="font-mono text-xs uppercase tracking-widest text-pine">Portfolio Governance &amp; FastAPI Financial Analytics</p><h1 className="mt-1 font-serif text-3xl text-ink">{an?.portfolio_name || 'Owner Portal'}</h1></div>
        <button type="button" onClick={() => setShowCreate(!showCreate)} className="btn-pine">{showCreate ? 'Close Form' : '+ Register Property'}</button>
      </div>
      {notice && <div className="editorial-card border-pine/30 bg-pine-tint p-3 text-xs text-pine">{notice}</div>}
      {showCreate && (
        <form onSubmit={handleCreateProperty} className="editorial-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
          <input className="editorial-input" placeholder="Property Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <select className="editorial-input" value={form.propertyType} onChange={(e) => setForm({ ...form, propertyType: e.target.value })}><option value="APARTMENT">Apartment</option><option value="VILLA">Villa</option><option value="TOWNHOUSE">Townhouse</option><option value="STUDIO">Studio</option><option value="COMMERCIAL">Commercial</option></select>
          <input className="editorial-input" placeholder="Neighborhood" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} required />
          <input className="editorial-input sm:col-span-2" placeholder="Street Address" value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} required />
          <input className="editorial-input" placeholder="Postal Code" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} required />
          <textarea className="editorial-input sm:col-span-3" rows={2} placeholder="Architectural description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="sm:col-span-3"><button type="submit" className="btn-pine">Save Property</button></div>
        </form>
      )}
      {an && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiMetric label="Occupancy Rate" value={`${an.occupancy_rate_pct ?? 0}%`} subtext={`${an.occupied_units ?? 0} of ${an.total_units ?? 0} units actively leased`} />
          <KpiMetric label="Gross / Net Rental Yield" value={`${an.gross_rental_yield_pct ?? 0}% / ${an.net_rental_yield_pct ?? 0}%`} subtext={`Annualized Rent: ${formatINR(an.annualized_gross_rent)}`} />
          <KpiMetric label="Total Rent Arrears" value={formatINR(an.arrears?.total_arrears || 0)} subtext={`Arrears Rate: ${an.arrears?.arrears_rate_pct ?? 0}% • Maint Ratio: ${an.maintenance_cost_to_rent_ratio_pct ?? 0}%`} />
          <KpiMetric label="Blended Asset Valuation" value={formatINR(an.valuation?.blended_valuation || 0)} subtext={`Cap Rate ${an.valuation?.stated_assumptions?.market_cap_rate_pct ?? 5.2}% • GRM ${an.valuation?.stated_assumptions?.grm_multiplier ?? 16.5}x`} />
        </div>
      )}
      <div className="editorial-card overflow-hidden">
        <div className="border-b border-stoneLine bg-[#FAF8F4] px-5 py-3 font-serif text-lg text-ink">Owned Properties</div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-stoneLine font-mono text-[11px] uppercase text-ink-muted"><tr><th className="px-5 py-2.5">Property</th><th className="px-5 py-2.5">Neighborhood</th><th className="px-5 py-2.5">Type</th><th className="px-5 py-2.5 text-right">Occupancy</th></tr></thead><tbody className="divide-y divide-stoneLine/60">{(propsQ.data?.data || []).map((p) => (<tr key={p.id}><td className="px-5 py-3"><div className="font-medium text-ink">{p.name}</div><div className="text-xs text-ink-muted">{p.address_line1}</div></td><td className="px-5 py-3 text-ink-muted">{p.neighborhood}</td><td className="px-5 py-3 font-mono text-xs">{p.property_type}</td><td className="px-5 py-3 text-right font-mono tabular-nums">{p.occupied_units} / {p.total_units} leased</td></tr>))}</tbody></table></div>
      </div>
      <div className="editorial-card overflow-hidden">
        <div className="border-b border-stoneLine bg-[#FAF8F4] px-5 py-3 font-serif text-lg text-ink">Rental Applications Pipeline</div>
        <div className="divide-y divide-stoneLine/60">
          {(appsQ.data?.data || []).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div><div className="flex items-center gap-2"><span className="font-medium text-ink">{a.applicant_name}</span><StatusBadge status={a.status} /></div><div className="mt-1 text-xs text-ink-muted">{a.property_name} ({a.unit_code}) • Start {String(a.desired_start_date).slice(0, 10)} • {a.lease_term_months} mo • Income {formatINR(a.monthly_income)}/mo</div></div>
              {['SUBMITTED','UNDER_REVIEW'].includes(a.status) && (<div className="flex gap-2"><button type="button" onClick={() => handleReview(a.id, 'APPROVED')} className="btn-pine text-xs">Approve</button><button type="button" onClick={() => handleReview(a.id, 'REJECTED')} className="btn-outline text-xs text-copper">Reject</button></div>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
