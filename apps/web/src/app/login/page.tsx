'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { ApiClientError } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { role: 'Property Owner', email: 'owner@propertysphere.local', name: 'Meera Nair', route: '/owner' },
  { role: 'Broker', email: 'broker@propertysphere.local', name: 'Vikram Menon', route: '/broker' },
  { role: 'Prospective Tenant', email: 'prospect@propertysphere.local', name: 'Ananya Rao', route: '/' },
  { role: 'Active Tenant', email: 'tenant@propertysphere.local', name: 'Karthik Iyer', route: '/tenant' },
  { role: 'Facility Manager', email: 'facility@propertysphere.local', name: 'Suresh Kulkarni', route: '/maintenance' },
  { role: 'Administrator', email: 'admin@propertysphere.local', name: 'Priya Subramanian', route: '/admin' }
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('owner@propertysphere.local');
  const [password, setPassword] = useState('PropertySphere#2026');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function doLogin(e: string, p: string, redirect = '/owner') {
    setErr(null); setBusy(true);
    try { await login(e, p); router.push(redirect); }
    catch (ex) { setErr(ex instanceof ApiClientError ? ex.message : 'Unable to sign in'); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="border-b border-stoneLine pb-4"><p className="font-mono text-xs uppercase tracking-widest text-pine">RBAC Session Authentication</p><h1 className="mt-1 font-serif text-3xl text-ink">Sign in to PropertySphere</h1></div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
        <form onSubmit={(ev) => { ev.preventDefault(); doLogin(email, password, '/'); }} className="editorial-card space-y-4 p-6 md:col-span-5">
          <h2 className="font-serif text-lg text-ink">Credentials</h2>
          {err && <div className="rounded border border-copper/30 bg-copper-tint p-2.5 text-xs text-copper">{err}</div>}
          <div><label className="block text-xs font-medium text-ink">Email</label><input type="email" className="editorial-input mt-1 w-full" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div><label className="block text-xs font-medium text-ink">Password</label><input type="password" className="editorial-input mt-1 w-full" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          <button type="submit" disabled={busy} className="btn-pine w-full">{busy ? 'Authenticating...' : 'Sign In'}</button>
        </form>
        <div className="editorial-card p-6 md:col-span-7">
          <h2 className="font-serif text-lg text-ink">Quick Switch — 6 Seeded Cohort Personas</h2>
          <p className="mt-1 text-xs text-ink-muted">Synthetic accounts with server-enforced JWT + RBAC (password: <code className="font-mono">PropertySphere#2026</code>).</p>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button key={acc.email} type="button" disabled={busy} onClick={() => doLogin(acc.email, 'PropertySphere#2026', acc.route)} className="rounded border border-stoneLine bg-paper p-3 text-left transition-colors hover:border-pine hover:bg-white">
                <div className="font-mono text-[10px] uppercase tracking-wider text-pine">{acc.role}</div>
                <div className="mt-0.5 text-sm font-medium text-ink">{acc.name}</div>
                <div className="text-[11px] text-ink-muted">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
