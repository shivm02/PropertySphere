import React from 'react';

export function ArchitectureArtwork({ variant = 'courtyard', neighborhood = '', unitCode = '', className = 'h-48 w-full' }: { variant?: string; neighborhood?: string; unitCode?: string; className?: string }) {
  const palettes: Record<string, { sky: string; facade: string; accent: string; foliage: string }> = {
    courtyard: { sky: '#ECE8DF', facade: '#D8CFC0', accent: '#17332C', foliage: '#4B6B58' },
    villa: { sky: '#EFEAE0', facade: '#DFC9B4', accent: '#8F492B', foliage: '#3B5E4A' },
    townhouse: { sky: '#EAE6DF', facade: '#C88D72', accent: '#1F3A32', foliage: '#4F6D57' },
    loft: { sky: '#E8ECEB', facade: '#C7CDD1', accent: '#1E2A32', foliage: '#5E7466' },
    penthouse: { sky: '#ECEAE4', facade: '#D4CEC4', accent: '#17332C', foliage: '#42604F' },
    studio: { sky: '#ECE9E2', facade: '#CFC9BE', accent: '#2D3A3A', foliage: '#5D7060' }
  };
  const pal = palettes[variant] || palettes.courtyard;
  return (
    <div className={`relative overflow-hidden bg-[#ECE8DF] border-b border-stoneLine ${className}`}>
      <svg viewBox="0 0 420 220" className="h-full w-full" role="img" aria-label={`Architectural elevation for ${neighborhood}`}>
        <rect width="420" height="220" fill={pal.sky} />
        <g stroke="#000" strokeOpacity="0.04" strokeWidth="1">
          {[55, 110, 165].map((y) => <line key={y} x1="0" y1={y} x2="420" y2={y} />)}
          {[105, 210, 315].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="220" />)}
        </g>
        <circle cx="352" cy="46" r="18" fill="#FAF8F3" stroke="#D1C9BA" strokeWidth="1" />
        {variant === 'villa' ? (
          <g>
            <rect x="64" y="96" width="290" height="84" fill={pal.facade} stroke="#3B3A36" strokeWidth="1.2" />
            <polygon points="52,96 209,46 366,96" fill={pal.accent} />
            <rect x="92" y="114" width="62" height="66" fill="#F8F6F1" stroke="#3B3A36" strokeWidth="1" />
            <rect x="176" y="114" width="68" height="44" fill="#2A463E" stroke="#3B3A36" strokeWidth="1" />
            <rect x="266" y="114" width="62" height="66" fill="#F8F6F1" stroke="#3B3A36" strokeWidth="1" />
          </g>
        ) : variant === 'townhouse' ? (
          <g>
            <rect x="78" y="64" width="84" height="116" fill={pal.facade} stroke="#3B3A36" strokeWidth="1.2" />
            <rect x="162" y="48" width="96" height="132" fill="#D5A188" stroke="#3B3A36" strokeWidth="1.2" />
            <rect x="258" y="68" width="84" height="112" fill={pal.facade} stroke="#3B3A36" strokeWidth="1.2" />
            {[94, 128, 180, 218, 274, 308].map((x) => (
              <g key={x}><rect x={x} y="82" width="20" height="30" fill="#F7F5F0" stroke="#3B3A36" strokeWidth="0.9" /><rect x={x} y="126" width="20" height="30" fill="#26423A" stroke="#3B3A36" strokeWidth="0.9" /></g>
            ))}
          </g>
        ) : variant === 'penthouse' || variant === 'loft' ? (
          <g>
            <rect x="86" y="38" width="248" height="142" fill={pal.facade} stroke="#3B3A36" strokeWidth="1.2" />
            <rect x="76" y="32" width="268" height="10" fill={pal.accent} />
            <rect x="102" y="54" width="216" height="34" fill="#253A36" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="102" y="100" width="216" height="32" fill="#F6F4EF" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="102" y="144" width="136" height="36" fill="#2F4A44" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="250" y="144" width="68" height="36" fill="#F6F4EF" stroke="#3B3A36" strokeWidth="0.9" />
          </g>
        ) : (
          <g>
            <rect x="66" y="58" width="288" height="122" fill={pal.facade} stroke="#3B3A36" strokeWidth="1.2" />
            <rect x="58" y="52" width="304" height="9" fill={pal.accent} />
            <rect x="88" y="76" width="70" height="44" fill="#F7F5F0" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="174" y="76" width="72" height="104" fill="#224139" stroke="#3B3A36" strokeWidth="1" />
            <rect x="262" y="76" width="70" height="44" fill="#F7F5F0" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="88" y="132" width="70" height="48" fill="#EFECE5" stroke="#3B3A36" strokeWidth="0.9" />
            <rect x="262" y="132" width="70" height="48" fill="#EFECE5" stroke="#3B3A36" strokeWidth="0.9" />
          </g>
        )}
        <circle cx="52" cy="176" r="22" fill={pal.foliage} fillOpacity="0.88" />
        <circle cx="368" cy="172" r="26" fill={pal.foliage} fillOpacity="0.82" />
        <line x1="20" y1="180" x2="400" y2="180" stroke="#3B3A36" strokeWidth="1.2" />
        <text x="22" y="203" fontSize="9.5" fontFamily="monospace" fill="#5A6067" letterSpacing="1">
          ELEVATION // {unitCode || 'RESIDENCE'} — {neighborhood.toUpperCase()}
        </text>
      </svg>
    </div>
  );
}
