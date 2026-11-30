'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR } from '@/lib/api';
import { ArchitectureArtwork } from '@/components/ArchitectureArtwork';
import { PropertyMap } from '@/components/PropertyMap';
import { StatusBadge } from '@/components/StatusBadge';

const ANCHORS = [
  { label: 'Indiranagar', lat: 12.9749, lng: 77.6412 }, { label: 'Koramangala', lat: 12.9296, lng: 77.6285 },
  { label: 'Jayanagar', lat: 12.9255, lng: 77.5838 }, { label: 'Sadashivanagar', lat: 13.0094, lng: 77.5752 },
  { label: 'Whitefield', lat: 12.9682, lng: 77.7478 }
];

export default function HomePage() {
  const [q, setQ] = useState('');
  const [propertyType, setPropertyType] = useState('ALL');
  const [minBedrooms, setMinBedrooms] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [radiusKm, setRadiusKm] = useState(18);
  const [sortBy, setSortBy] = useState('distance');
  const [anchor, setAnchor] = useState(ANCHORS[0]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const params = new URLSearchParams({ lat: String(anchor.lat), lng: String(anchor.lng), radiusKm: String(radiusKm), sortBy });
  if (q.trim()) params.set('q', q.trim());
  if (propertyType !== 'ALL') params.set('propertyType', propertyType);
  if (minBedrooms) params.set('minBedrooms', minBedrooms);
  if (maxRent) params.set('maxRent', maxRent);

  const { data, isLoading, error } = useQuery({
    queryKey: ['listings', params.toString()],
    queryFn: () => apiFetch<{ data: any[]; meta?: { geospatialEngine?: string; areaAnalytics?: any[] } }>(`/listings?${params.toString()}`)
  });
  const listings = data?.data || [];
  const areaAnalytics = data?.meta?.areaAnalytics || [];

  return (
    <div className="space-y-6">
      <section className="border-b border-stoneLine pb-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-pine">Curated Residential &amp; Commercial Portfolio // Bengaluru</p>
            <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">Architectural spaces managed across the complete rental lifecycle.</h1>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {ANCHORS.map((a) => (
              <button key={a.label} type="button" onClick={() => setAnchor(a)} className={`rounded border px-2.5 py-1 font-mono transition-colors ${anchor.label === a.label ? 'border-pine bg-pine text-white' : 'border-stoneLine bg-white text-ink-muted hover:border-pine'}`}>Near {a.label}</button>
            ))}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input aria-label="Search properties" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search address, building, area..." className="editorial-input lg:col-span-2" />
          <select aria-label="Property type" value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="editorial-input">
            <option value="ALL">All Property Types</option><option value="APARTMENT">Apartment</option><option value="VILLA">Villa</option><option value="TOWNHOUSE">Townhouse</option><option value="STUDIO">Studio</option><option value="COMMERCIAL">Commercial</option>
          </select>
          <select aria-label="Minimum bedrooms" value={minBedrooms} onChange={(e) => setMinBedrooms(e.target.value)} className="editorial-input">
            <option value="">Any Bedrooms</option><option value="1">1+ BHK</option><option value="2">2+ BHK</option><option value="3">3+ BHK</option><option value="4">4+ BHK</option>
          </select>
          <input type="number" aria-label="Maximum monthly rent" value={maxRent} onChange={(e) => setMaxRent(e.target.value)} placeholder="Max rent (INR)" className="editorial-input tabular-nums" />
          <select aria-label="Sort listings" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="editorial-input">
            <option value="distance">Sort: Nearest</option><option value="rent_asc">Rent: Low to High</option><option value="rent_desc">Rent: High to Low</option><option value="value_score">Value Score</option>
          </select>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <label className="flex items-center gap-3"><span className="font-mono uppercase">Search Radius: {radiusKm} km</span><input type="range" min={2} max={25} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} className="accent-pine" /></label>
          <span className="font-mono">Engine: {data?.meta?.geospatialEngine === 'fastapi' ? 'FastAPI Haversine Geospatial Service' : 'Standard SQL Index'}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {isLoading && <div className="editorial-card p-8 text-center text-sm text-ink-muted">Querying geospatial inventory...</div>}
          {error && <div className="editorial-card border-copper/40 bg-copper-tint p-4 text-sm text-copper">Unable to reach listings API. Verify the backend container is running on port 4013.</div>}
          {!isLoading && !error && listings.length === 0 && <div className="editorial-card p-8 text-center text-sm text-ink-muted">No published residences match these criteria within {radiusKm} km of {anchor.label}.</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {listings.map((item) => (
              <article key={item.id} onMouseEnter={() => setSelectedId(item.id)} className={`editorial-card flex flex-col overflow-hidden transition-colors ${selectedId === item.id ? 'border-pine ring-1 ring-pine/30' : ''}`}>
                <ArchitectureArtwork variant={item.architecture_variant} neighborhood={item.neighborhood} unitCode={item.unit_code} className="h-44 w-full" />
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">{item.neighborhood} • {item.property_type}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h2 className="mt-1.5 font-serif text-lg leading-snug text-ink"><Link href={`/listings/${item.id}`} className="hover:text-pine">{item.title}</Link></h2>
                  <p className="mt-1 text-xs text-ink-muted line-clamp-2">{item.summary}</p>
                  <div className="mt-3 grid grid-cols-3 border-y border-stoneLine py-2 font-mono text-[11px] text-ink-muted tabular-nums">
                    <div>{item.bedrooms > 0 ? `${item.bedrooms} Bed` : 'Studio'}</div>
                    <div>{Number(item.area_sqft).toLocaleString()} sq.ft</div>
                    <div>{item.distance_km !== undefined ? `${item.distance_km.toFixed(1)} km` : item.unit_code}</div>
                  </div>
                  <div className="mt-auto flex items-baseline justify-between pt-3">
                    <div><span className="font-serif text-xl text-ink tabular-nums">{formatINR(item.asking_rent)}</span><span className="text-xs text-ink-muted"> / mo</span></div>
                    <Link href={`/listings/${item.id}`} className="font-mono text-xs font-medium text-pine hover:underline">Inspect Dossier &rarr;</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
        <aside className="space-y-4 lg:col-span-5">
          <PropertyMap listings={listings} centerLat={anchor.lat} centerLng={anchor.lng} radiusKm={radiusKm} selectedId={selectedId} onSelect={(id) => setSelectedId(id)} />
          <div className="editorial-card p-4">
            <div className="flex items-center justify-between border-b border-stoneLine pb-2.5"><h3 className="font-serif text-base text-ink">Neighborhood Rental Benchmarks</h3><span className="font-mono text-[10px] uppercase text-ink-muted">FastAPI Geo Stats</span></div>
            {areaAnalytics.length === 0 ? <p className="mt-3 text-xs text-ink-muted">Adjust search radius to inspect neighborhood rent benchmarks.</p> : (
              <table className="mt-2 w-full text-left text-xs">
                <thead><tr className="border-b border-stoneLine font-mono text-[10px] uppercase text-ink-muted"><th className="py-2">Locality</th><th className="py-2 text-right">Avg Rent</th><th className="py-2 text-right">Rs / sq.ft</th><th className="py-2 text-right">Avg Dist</th></tr></thead>
                <tbody className="divide-y divide-stoneLine/60 tabular-nums">
                  {areaAnalytics.map((a) => (<tr key={a.neighborhood}><td className="py-2 font-medium text-ink">{a.neighborhood} ({a.listing_count})</td><td className="py-2 text-right font-mono">{formatINR(a.avg_monthly_rent)}</td><td className="py-2 text-right font-mono">{a.avg_rent_per_sqft.toFixed(1)}</td><td className="py-2 text-right font-mono">{a.avg_distance_km.toFixed(1)} km</td></tr>))}
                </tbody>
              </table>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
