'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, ApiClientError, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { applicationFormSchema, inquiryFormSchema } from '@/lib/schemas';
import { ArchitectureArtwork } from '@/components/ArchitectureArtwork';
import { StatusBadge } from '@/components/StatusBadge';

export default function ListingDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'inquiry' | 'visit' | 'apply'>('inquiry');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [inq, setInq] = useState({ prospectName: user?.fullName || '', prospectEmail: user?.email || '', prospectPhone: '', desiredMoveIn: '2026-12-15', message: '' });
  const [visit, setVisit] = useState({ date: '2026-12-06', startTime: '11:00', notes: 'Inspect balcony lighting and parking bay.' });
  const [appForm, setAppForm] = useState({ desiredStartDate: '2026-12-15', leaseTermMonths: '12', monthlyIncome: '260000', employerName: 'Acme Systems India Pvt Ltd', occupantsCount: '2' });

  const { data, isLoading } = useQuery({ queryKey: ['listing-detail', params.id], queryFn: () => apiFetch<{ data: any }>(`/listings/${params.id}`) });
  const listing = data?.data;

  async function handleInquiry(e: React.FormEvent) {
    e.preventDefault(); setFeedback(null);
    const parsed = inquiryFormSchema.safeParse(inq);
    if (!parsed.success) { setFeedback({ type: 'err', msg: parsed.error.errors[0].message }); return; }
    setSubmitting(true);
    try { await apiFetch('/inquiries', { method: 'POST', body: JSON.stringify({ listingId: params.id, ...parsed.data }) }); setFeedback({ type: 'ok', msg: 'Inquiry submitted to broker. Check Mailpit (port 8035) for sandbox confirmation.' }); }
    catch (err) { setFeedback({ type: 'err', msg: err instanceof ApiClientError ? err.message : 'Submission failed' }); }
    finally { setSubmitting(false); }
  }

  async function handleVisit(e: React.FormEvent) {
    e.preventDefault(); setFeedback(null);
    if (!user) { setFeedback({ type: 'err', msg: 'Sign in first to schedule a site visit.' }); return; }
    setSubmitting(true);
    try {
      const startIso = new Date(`${visit.date}T${visit.startTime}:00Z`).toISOString();
      const endIso = new Date(new Date(startIso).getTime() + 3600000).toISOString();
      await apiFetch('/inquiries/visits', { method: 'POST', body: JSON.stringify({ listingId: params.id, scheduledStart: startIso, scheduledEnd: endIso, notes: visit.notes }) });
      setFeedback({ type: 'ok', msg: 'Site visit confirmed and added to broker schedule.' });
    } catch (err) { setFeedback({ type: 'err', msg: err instanceof ApiClientError ? err.message : 'Unable to book slot' }); }
    finally { setSubmitting(false); }
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault(); setFeedback(null);
    if (!user) { setFeedback({ type: 'err', msg: 'Sign in as Prospective Tenant or Active Tenant to apply.' }); return; }
    const parsed = applicationFormSchema.safeParse(appForm);
    if (!parsed.success) { setFeedback({ type: 'err', msg: parsed.error.errors[0].message }); return; }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ notice?: string }>('/applications', { method: 'POST', idempotencyKey: `apply-${params.id}-${user.id}-${parsed.data.desiredStartDate}`, body: JSON.stringify({ listingId: params.id, ...parsed.data }) });
      setFeedback({ type: 'ok', msg: res.notice || 'Application submitted cleanly (non-binding until owner approval & lease execution).' });
    } catch (err) { setFeedback({ type: 'err', msg: err instanceof ApiClientError ? err.message : 'Application failed' }); }
    finally { setSubmitting(false); }
  }

  if (isLoading) return <div className="editorial-card p-8 text-sm text-ink-muted">Loading property dossier...</div>;
  if (!listing) return <div className="editorial-card p-8 text-sm text-copper">Listing not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-xs"><Link href="/" className="font-mono text-pine hover:underline">&larr; Back to Listings</Link><span className="font-mono text-ink-muted">UNIT REF // {listing.unit_code}</span></div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="editorial-card overflow-hidden">
            <ArchitectureArtwork variant={listing.architecture_variant} neighborhood={listing.neighborhood} unitCode={listing.unit_code} className="h-64 w-full" />
            <div className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs uppercase tracking-wider text-ink-muted">{listing.property_name} • {listing.neighborhood}, {listing.city}</span><StatusBadge status={listing.status} /></div>
              <h1 className="mt-2 font-serif text-3xl text-ink">{listing.title}</h1>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{listing.property_description}</p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-y border-stoneLine py-4 sm:grid-cols-4 tabular-nums">
                <div><div className="font-mono text-[10px] uppercase text-ink-muted">Monthly Rent</div><div className="mt-0.5 font-serif text-xl text-ink">{formatINR(listing.asking_rent)}</div></div>
                <div><div className="font-mono text-[10px] uppercase text-ink-muted">Security Deposit</div><div className="mt-0.5 font-serif text-xl text-ink">{formatINR(listing.deposit_amount)}</div></div>
                <div><div className="font-mono text-[10px] uppercase text-ink-muted">Area</div><div className="mt-0.5 font-mono text-base text-ink">{Number(listing.area_sqft).toLocaleString()} sq.ft</div></div>
                <div><div className="font-mono text-[10px] uppercase text-ink-muted">Configuration</div><div className="mt-0.5 font-mono text-base text-ink">{listing.bedrooms}B / {listing.bathrooms}BA</div></div>
              </div>
              <div className="mt-4">
                <h2 className="font-mono text-xs uppercase tracking-wider text-ink-muted">Amenities &amp; Transit</h2>
                <div className="mt-2 flex flex-wrap gap-2">{(listing.amenities || []).map((a: string) => <span key={a} className="rounded border border-stoneLine bg-paper px-2.5 py-1 text-xs text-ink">{a}</span>)}</div>
                {listing.map && (<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-stoneLine bg-[#FAF8F4] px-3 py-2 text-xs"><span>Transit Hub: <strong>{listing.map.transitHub}</strong></span><a href={listing.map.openStreetMapUrl} target="_blank" rel="noreferrer" className="font-mono text-pine hover:underline">Open in OpenStreetMap &rarr;</a></div>)}
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="editorial-card p-5">
            <div className="flex border-b border-stoneLine text-xs font-medium">
              {[{ id: 'inquiry', label: '1. Inquire' }, { id: 'visit', label: '2. Site Visit' }, { id: 'apply', label: '3. Apply' }].map((t) => (
                <button key={t.id} type="button" onClick={() => { setActiveTab(t.id as any); setFeedback(null); }} className={`flex-1 border-b-2 pb-2.5 font-mono uppercase tracking-wider ${activeTab === t.id ? 'border-pine text-pine' : 'border-transparent text-ink-muted'}`}>{t.label}</button>
              ))}
            </div>
            {feedback && <div className={`mt-4 rounded border p-3 text-xs ${feedback.type === 'ok' ? 'border-pine/30 bg-pine-tint text-pine' : 'border-copper/30 bg-copper-tint text-copper'}`}>{feedback.msg}</div>}
            {activeTab === 'inquiry' && (
              <form onSubmit={handleInquiry} className="mt-4 space-y-3">
                <div><label className="block text-xs font-medium text-ink">Full Name</label><input className="editorial-input mt-1 w-full" value={inq.prospectName} onChange={(e) => setInq({ ...inq, prospectName: e.target.value })} required /></div>
                <div><label className="block text-xs font-medium text-ink">Email</label><input type="email" className="editorial-input mt-1 w-full" value={inq.prospectEmail} onChange={(e) => setInq({ ...inq, prospectEmail: e.target.value })} required /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-xs font-medium text-ink">Phone</label><input className="editorial-input mt-1 w-full" value={inq.prospectPhone} onChange={(e) => setInq({ ...inq, prospectPhone: e.target.value })} /></div>
                  <div><label className="block text-xs font-medium text-ink">Move-In</label><input type="date" className="editorial-input mt-1 w-full" value={inq.desiredMoveIn} onChange={(e) => setInq({ ...inq, desiredMoveIn: e.target.value })} /></div>
                </div>
                <div><label className="block text-xs font-medium text-ink">Message</label><textarea rows={3} className="editorial-input mt-1 w-full" value={inq.message} onChange={(e) => setInq({ ...inq, message: e.target.value })} required /></div>
                <button type="submit" disabled={submitting} className="btn-pine w-full">{submitting ? 'Sending...' : 'Send Inquiry'}</button>
              </form>
            )}
            {activeTab === 'visit' && (
              <form onSubmit={handleVisit} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-xs font-medium text-ink">Date</label><input type="date" className="editorial-input mt-1 w-full" value={visit.date} onChange={(e) => setVisit({ ...visit, date: e.target.value })} /></div>
                  <div><label className="block text-xs font-medium text-ink">Start Time (UTC)</label><input type="time" className="editorial-input mt-1 w-full" value={visit.startTime} onChange={(e) => setVisit({ ...visit, startTime: e.target.value })} /></div>
                </div>
                <div><label className="block text-xs font-medium text-ink">Notes</label><textarea rows={3} className="editorial-input mt-1 w-full" value={visit.notes} onChange={(e) => setVisit({ ...visit, notes: e.target.value })} /></div>
                <button type="submit" disabled={submitting} className="btn-pine w-full">{submitting ? 'Scheduling...' : 'Schedule Site Visit'}</button>
              </form>
            )}
            {activeTab === 'apply' && (
              <form onSubmit={handleApply} className="mt-4 space-y-3">
                <div className="rounded border border-stoneLine bg-paper p-2.5 text-[11px] text-ink-muted"><strong>Lifecycle Rule:</strong> Submitting an application does not confirm tenancy until owner approval, sandbox e-sign, and deposit verification complete.</div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-xs font-medium text-ink">Start Date</label><input type="date" className="editorial-input mt-1 w-full" value={appForm.desiredStartDate} onChange={(e) => setAppForm({ ...appForm, desiredStartDate: e.target.value })} /></div>
                  <div><label className="block text-xs font-medium text-ink">Term (Months)</label><input type="number" className="editorial-input mt-1 w-full" value={appForm.leaseTermMonths} onChange={(e) => setAppForm({ ...appForm, leaseTermMonths: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-xs font-medium text-ink">Monthly Income</label><input type="number" className="editorial-input mt-1 w-full" value={appForm.monthlyIncome} onChange={(e) => setAppForm({ ...appForm, monthlyIncome: e.target.value })} /></div>
                  <div><label className="block text-xs font-medium text-ink">Occupants</label><input type="number" className="editorial-input mt-1 w-full" value={appForm.occupantsCount} onChange={(e) => setAppForm({ ...appForm, occupantsCount: e.target.value })} /></div>
                </div>
                <div><label className="block text-xs font-medium text-ink">Employer</label><input className="editorial-input mt-1 w-full" value={appForm.employerName} onChange={(e) => setAppForm({ ...appForm, employerName: e.target.value })} /></div>
                <button type="submit" disabled={submitting} className="btn-pine w-full">{submitting ? 'Submitting...' : 'Submit Rental Application'}</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
