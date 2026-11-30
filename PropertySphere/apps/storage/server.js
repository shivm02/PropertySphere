'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const url = require('url');

const PORT = Number(process.env.PORT || 9000);
const DATA_DIR = process.env.STORAGE_DATA_DIR || '/data/buckets';
const SIGNING_SECRET = process.env.STORAGE_SIGNING_SECRET || 'replace_with_storage_hmac_secret_min_32_chars_dev';

fs.mkdirSync(DATA_DIR, { recursive: true });

function safeSegment(seg) { return seg.replace(/[^a-zA-Z0-9._-]/g, '_'); }

function resolveObjectPath(bucket, key) {
  const target = path.resolve(DATA_DIR, safeSegment(bucket), key.split('/').map(safeSegment).join('/'));
  if (!target.startsWith(path.resolve(DATA_DIR))) throw new Error('Invalid object path');
  return target;
}

function verifySignature(method, bucket, key, expires, sig, userId) {
  if (!expires || !sig) return false;
  const expNum = Number(expires);
  if (!Number.isFinite(expNum) || Date.now() > expNum) return false;
  const payload = `${method}:${bucket}:${key}:${expNum}:${userId || ''}`;
  const expected = crypto.createHmac('sha256', SIGNING_SECRET).update(payload).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(sig, 'hex'));
  } catch { return false; }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url || '/', true);
  const pathname = parsed.pathname || '/';
  if (pathname === '/health' && req.method === 'GET') {
    return sendJson(res, 200, { status: 'ok', service: 'propertysphere-storage', timestamp: new Date().toISOString() });
  }
  const match = pathname.match(/^\/objects\/([^/]+)\/(.+)$/);
  if (!match) return sendJson(res, 404, { error: 'Not Found' });

  const bucket = decodeURIComponent(match[1]);
  const key = decodeURIComponent(match[2]);
  const isInternal = req.headers['x-storage-internal-secret'] === SIGNING_SECRET;

  if (req.method === 'PUT') {
    if (!isInternal) return sendJson(res, 403, { error: 'Forbidden: internal service authentication required' });
    const chunks = [];
    let totalBytes = 0;
    req.on('data', (c) => { totalBytes += c.length; if (totalBytes <= 10 * 1024 * 1024) chunks.push(c); });
    req.on('end', () => {
      if (totalBytes > 10 * 1024 * 1024) return sendJson(res, 413, { error: 'Object exceeds 10MB limit' });
      try {
        const buf = Buffer.concat(chunks);
        const filePath = resolveObjectPath(bucket, key);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, buf);
        const meta = { bucket, key, size: buf.length, contentType: req.headers['content-type'] || 'application/octet-stream', sha256: crypto.createHash('sha256').update(buf).digest('hex'), uploadedAt: new Date().toISOString() };
        fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify(meta));
        return sendJson(res, 201, meta);
      } catch { return sendJson(res, 400, { error: 'Invalid object key' }); }
    });
    return;
  }

  if (req.method === 'GET') {
    const { expires, sig, uid } = parsed.query;
    if (!isInternal && !verifySignature('GET', bucket, key, expires, sig, uid)) {
      return sendJson(res, 403, { error: 'Forbidden: invalid or expired presigned URL' });
    }
    try {
      const filePath = resolveObjectPath(bucket, key);
      if (!fs.existsSync(filePath)) return sendJson(res, 404, { error: 'Object not found' });
      let contentType = 'application/octet-stream';
      if (fs.existsSync(`${filePath}.meta.json`)) {
        contentType = JSON.parse(fs.readFileSync(`${filePath}.meta.json`, 'utf8')).contentType || contentType;
      }
      const data = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': data.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(data);
    } catch { return sendJson(res, 400, { error: 'Invalid request' }); }
  }
  return sendJson(res, 405, { error: 'Method Not Allowed' });
});

server.listen(PORT, '0.0.0.0', () => console.log(JSON.stringify({ level: 'info', msg: 'PropertySphere storage listening', port: PORT })));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
