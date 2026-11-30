import React from 'react';
export function KpiMetric({ label, value, subtext }: { label: string; value: string; subtext?: string }) {
  return (
    <div className="editorial-card p-4">
      <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">{label}</div>
      <div className="mt-1.5 font-serif text-2xl font-normal text-ink tabular-nums">{value}</div>
      {subtext && <div className="mt-1 text-xs text-ink-muted">{subtext}</div>}
    </div>
  );
}
