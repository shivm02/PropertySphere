'use client';
import React from 'react';
import { formatCompactINR } from '@/lib/api';

export interface MapListingPin { id: string; title: string; neighborhood: string; asking_rent: number | string; latitude: number; longitude: number; unit_code: string; }
const BOUNDS = { minLat: 12.895, maxLat: 13.035, minLng: 77.545, maxLng: 77.775 };
function project(lat: number, lng: number) {
  return {
    x: Math.max(24, Math.min(576, 24 + ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 552)),
    y: Math.max(24, Math.min(356, 24 + (1 - (lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 332))
  };
}

export function PropertyMap({ listings, centerLat, centerLng, radiusKm, selectedId, onSelect }: { listings: MapListingPin[]; centerLat: number; centerLng: number; radiusKm: number; selectedId?: string | null; onSelect: (id: string) => void }) {
  const center = project(centerLat, centerLng);
  const ringRadius = Math.min(260, Math.max(18, radiusKm * (332 / ((BOUNDS.maxLat - BOUNDS.minLat) * 111))));
  const zones = [
    { name: 'Sadashivanagar', lat: 13.012, lng: 77.575 }, { name: 'Indiranagar', lat: 12.978, lng: 77.641 },
    { name: 'Whitefield', lat: 12.968, lng: 77.745 }, { name: 'Jayanagar', lat: 12.925, lng: 77.584 },
    { name: 'Koramangala', lat: 12.931, lng: 77.629 }, { name: 'HSR Layout', lat: 12.910, lng: 77.646 }
  ];
  return (
    <div className="editorial-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-stoneLine bg-[#FAF8F4] px-4 py-2.5 text-xs">
        <span className="font-mono uppercase tracking-wider text-ink-muted">Geospatial Index // Bengaluru Basin</span>
        <span className="font-mono text-pine">Radius {radiusKm} km ({listings.length} matched)</span>
      </div>
      <div className="relative bg-[#EFECE4]">
        <svg viewBox="0 0 600 380" className="w-full h-[340px] block" role="img" aria-label="Interactive property map">
          <g stroke="#DCD7CC" strokeWidth="1">
            {[60,120,180,240,300,360,420,480,540].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="380" />)}
            {[60,120,180,240,300].map((y) => <line key={y} x1="0" y1={y} x2="600" y2={y} />)}
          </g>
          <path d="M 40 165 Q 240 150 560 178" fill="none" stroke="#DFD9CC" strokeWidth="6" />
          <path d="M 190 25 Q 230 190 265 360" fill="none" stroke="#DFD9CC" strokeWidth="5" />
          <ellipse cx="105" cy="96" rx="22" ry="12" fill="#D4E0DE" stroke="#B8CBC8" strokeWidth="1" />
          <ellipse cx="290" cy="316" rx="26" ry="11" fill="#D4E0DE" stroke="#B8CBC8" strokeWidth="1" />
          <circle cx={center.x} cy={center.y} r={ringRadius} fill="#17332C" fillOpacity="0.06" stroke="#17332C" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="5 4" />
          <circle cx={center.x} cy={center.y} r="4" fill="#A8532E" />
          {zones.map((z) => { const pt = project(z.lat, z.lng); return <text key={z.name} x={pt.x} y={pt.y + 22} textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#6B6E68" letterSpacing="0.8">{z.name.toUpperCase()}</text>; })}
          {listings.map((item) => {
            const pt = project(Number(item.latitude), Number(item.longitude));
            const active = selectedId === item.id;
            return (
              <g key={item.id} transform={`translate(${pt.x}, ${pt.y})`} onClick={() => onSelect(item.id)} className="cursor-pointer">
                <rect x="-32" y="-14" width="64" height="24" rx="3" fill={active ? '#A8532E' : '#17332C'} stroke="#FFFFFF" strokeWidth="1.5" />
                <text x="0" y="2" textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="600" fill="#FFFFFF">{formatCompactINR(Number(item.asking_rent))}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
