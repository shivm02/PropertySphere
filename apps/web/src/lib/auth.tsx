'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch } from './api';

export interface AuthUser { id: string; email: string; fullName: string; role: 'OWNER'|'BROKER'|'PROSPECTIVE_TENANT'|'ACTIVE_TENANT'|'FACILITY_MANAGER'|'ADMIN'; }
interface AuthContextValue { user: AuthUser | null; loading: boolean; login: (e: string, p: string) => Promise<AuthUser>; logout: () => Promise<void>; }
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem('ps_user') : null;
    const tok = typeof window !== 'undefined' ? window.localStorage.getItem('ps_access_token') : null;
    if (raw && tok) { try { setUser(JSON.parse(raw)); } catch { window.localStorage.removeItem('ps_user'); } }
    setLoading(false);
  }, []);
  async function login(email: string, password: string): Promise<AuthUser> {
    const res = await apiFetch<{ data: { user: AuthUser; accessToken: string; refreshToken: string } }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    window.localStorage.setItem('ps_access_token', res.data.accessToken);
    window.localStorage.setItem('ps_refresh_token', res.data.refreshToken);
    window.localStorage.setItem('ps_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  }
  async function logout(): Promise<void> {
    const refreshToken = window.localStorage.getItem('ps_refresh_token');
    try { await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }); } catch { /* ignore */ }
    window.localStorage.removeItem('ps_access_token');
    window.localStorage.removeItem('ps_refresh_token');
    window.localStorage.removeItem('ps_user');
    setUser(null);
  }
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
