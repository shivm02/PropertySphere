import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { env } from '../../config/env';

export async function fetchWithRetry(url: string, options: RequestInit & { timeoutMs?: number; retries?: number } = {}): Promise<globalThis.Response> {
  const { timeoutMs = 4000, retries = 2, ...init } = options;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (res.status >= 500 && attempt < retries) { await new Promise((r) => setTimeout(r, 150 * (attempt + 1))); continue; }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export function createPresignedStorageUrl(bucket: string, key: string, userId: string, ttlSeconds = 300): { url: string; expiresAt: string } {
  const expiresMs = Date.now() + ttlSeconds * 1000;
  const sig = crypto.createHmac('sha256', env.STORAGE_SIGNING_SECRET).update(`GET:${bucket}:${key}:${expiresMs}:${userId}`).digest('hex');
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return { url: `${env.STORAGE_PUBLIC_URL}/objects/${encodeURIComponent(bucket)}/${encodedKey}?expires=${expiresMs}&uid=${encodeURIComponent(userId)}&sig=${sig}`, expiresAt: new Date(expiresMs).toISOString() };
}

export async function uploadObjectToStorage(bucket: string, key: string, content: Buffer, contentType: string): Promise<{ sha256: string; size: number; storedRemotely: boolean }> {
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  try {
    const encodedKey = key.split('/').map(encodeURIComponent).join('/');
    const res = await fetchWithRetry(`${env.STORAGE_SERVICE_URL}/objects/${encodeURIComponent(bucket)}/${encodedKey}`, {
      method: 'PUT', headers: { 'Content-Type': contentType, 'x-storage-internal-secret': env.STORAGE_SIGNING_SECRET }, body: new Uint8Array(content), timeoutMs: 3500, retries: 1
    });
    return { sha256, size: content.length, storedRemotely: res.ok };
  } catch { return { sha256, size: content.length, storedRemotely: false }; }
}

export function createSandboxEsignEnvelope(leaseId: string, tenantEmail: string, ownerEmail: string) {
  const envelopeId = `env_sandbox_${crypto.randomBytes(8).toString('hex')}`;
  const signingToken = crypto.createHmac('sha256', env.ESIGN_SANDBOX_SECRET).update(`${envelopeId}:${leaseId}:${tenantEmail}:${ownerEmail}`).digest('hex');
  return { envelopeId, environment: env.ESIGN_ENVIRONMENT, legallyBinding: false as const, watermark: 'SANDBOX NON-BINDING DEMO ENVELOPE - EDUCATIONAL TESTING ONLY', signingToken, status: 'SENT_SANDBOX' as const };
}

export function signPaymentWebhook(rawPayload: string): string {
  return crypto.createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET).update(rawPayload).digest('hex');
}

export function verifyPaymentWebhookSignature(rawPayload: string, signatureHeader?: string): boolean {
  if (!signatureHeader) return false;
  const expected = signPaymentWebhook(rawPayload);
  try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signatureHeader.trim(), 'hex')); }
  catch { return false; }
}

const ANCHORS: Record<string, { transitHub: string }> = {
  indiranagar: { transitHub: 'Indiranagar Purple Line Metro (0.6 km)' },
  koramangala: { transitHub: 'Sony World / 80ft Rd Bus Spine (0.8 km)' },
  jayanagar: { transitHub: 'Jayanagar Green Line Metro (0.7 km)' },
  whitefield: { transitHub: 'Kadugodi / Whitefield Metro (1.1 km)' },
  sadashivanagar: { transitHub: 'Sankey Tank Promenade & Airport Expressway' },
  'hsr layout': { transitHub: 'Agara ORR Junction (0.9 km)' }
};

export function getMapMetadata(lat: number, lng: number, neighborhood: string) {
  return {
    provider: 'OpenStreetMap + Haversine Sandbox Adapter',
    latitude: lat,
    longitude: lng,
    transitHub: ANCHORS[neighborhood.toLowerCase()]?.transitHub || 'Metropolitan Arterial Corridor',
    openStreetMapUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`
  };
}

const transporter = nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: false });

export async function sendNotificationEmail(to: string, subject: string, text: string): Promise<{ delivered: boolean }> {
  if (env.NODE_ENV === 'test') return { delivered: true };
  try { await transporter.sendMail({ from: env.SMTP_FROM, to, subject: `[PropertySphere Sandbox] ${subject}`, text }); return { delivered: true }; }
  catch { return { delivered: false }; }
}
