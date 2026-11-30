'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';

const NAV = [
  { href: '/', label: 'Listings' }, { href: '/owner', label: 'Owner Portal' },
  { href: '/broker', label: 'Broker CRM' }, { href: '/tenant', label: 'Tenant Portal' },
  { href: '/leases', label: 'Leases' }, { href: '/maintenance', label: 'Maintenance' },
  { href: '/admin', label: 'Ops & Incidents' }
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  return (
    <header className="sticky top-0 z-30 border-b border-stoneLine bg-[#FAF9F6]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-serif text-xl tracking-tight text-pine">PropertySphere</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-ink-muted sm:inline">Asset &amp; Tenancy</span>
          </Link>
          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {NAV.map((item) => {
              const active = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href));
              return <Link key={item.href} href={item.href} className={`rounded px-3 py-1.5 text-sm transition-colors ${active ? 'bg-pine-tint font-medium text-pine' : 'text-ink-muted hover:text-ink'}`}>{item.label}</Link>;
            })}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <div className="text-xs font-medium text-ink">{user.fullName}</div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-pine">{user.role.replace(/_/g, ' ')}</div>
              </div>
              <Link href="/login" className="btn-outline text-xs">Switch Role</Link>
              <button type="button" onClick={() => logout()} className="text-xs text-ink-muted hover:text-copper">Sign out</button>
            </>
          ) : (
            <Link href="/login" className="btn-pine text-xs">Sign In / Demo Roles</Link>
          )}
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-t border-stoneLine px-4 py-2 lg:hidden">
        {NAV.map((item) => <Link key={item.href} href={item.href} className={`whitespace-nowrap rounded px-2.5 py-1 text-xs ${pathname === item.href ? 'bg-pine-tint font-medium text-pine' : 'text-ink-muted'}`}>{item.label}</Link>)}
      </div>
    </header>
  );
}
