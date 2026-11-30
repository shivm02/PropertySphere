export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4013/api/v1';

export interface ApiErrorShape { code: string; message: string; details?: Array<{ path: string; message: string }>; requestId?: string; }

export class ApiClientError extends Error {
  status: number; code: string; details?: Array<{ path: string; message: string }>; requestId?: string;
  constructor(status: number, err: ApiErrorShape) {
    super(err.message || 'Request failed');
    this.status = status; this.code = err.code || 'API_ERROR'; this.details = err.details; this.requestId = err.requestId;
  }
}

export function getStoredToken(): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem('ps_access_token');
}

export async function apiFetch<T>(path: string, options: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(options.headers as Record<string, string> | undefined) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError(res.status, body.error || { code: 'HTTP_ERROR', message: `Request failed (${res.status})` });
  return body as T;
}

export function formatINR(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export function formatCompactINR(value: number): string {
  if (value >= 10000000) return `Rs.${(value / 10000000).toFixed(2)} Cr`;
  if (value >= 100000) return `Rs.${(value / 100000).toFixed(2)} L`;
  if (value >= 1000) return `Rs.${Math.round(value / 1000)}k`;
  return `Rs.${value}`;
}
