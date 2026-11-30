import React from 'react';
const STYLES: Record<string, string> = {
  PUBLISHED: 'bg-pine-tint text-pine border-pine/20', AVAILABLE: 'bg-pine-tint text-pine border-pine/20',
  ACTIVE: 'bg-pine-tint text-pine border-pine/20', APPROVED: 'bg-pine-tint text-pine border-pine/20',
  PAID: 'bg-pine-tint text-pine border-pine/20', HELD: 'bg-pine-tint text-pine border-pine/20',
  RESOLVED: 'bg-pine-tint text-pine border-pine/20', SIGNED_SANDBOX: 'bg-pine-tint text-pine border-pine/20',
  SUCCEEDED: 'bg-pine-tint text-pine border-pine/20', OVERDUE: 'bg-copper-tint text-copper border-copper/25',
  MISMATCH_FLAGGED: 'bg-copper-tint text-copper border-copper/25', EMERGENCY: 'bg-copper-tint text-copper border-copper/25',
  HIGH: 'bg-copper-tint text-copper border-copper/25', REJECTED: 'bg-copper-tint text-copper border-copper/25',
  FAILED: 'bg-copper-tint text-copper border-copper/25'
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex items-center rounded px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide border ${STYLES[status] || 'bg-[#F0EDE6] text-[#454A50] border-stoneLine'}`}>{status.replace(/_/g, ' ')}</span>;
}
