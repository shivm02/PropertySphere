import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { env } from '../../config/env';
import { authenticate, hashToken, JwtUserPayload, signAccessToken, signRefreshToken, UserRole } from '../../middleware/auth';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../audit';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(), password: z.string().min(8).max(72),
  fullName: z.string().min(2).max(120), phone: z.string().min(6).max(30).optional(),
  role: z.enum(['OWNER','BROKER','PROSPECTIVE_TENANT','FACILITY_MANAGER']).default('PROSPECTIVE_TENANT')
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);
    const result = await pool.query(
      `INSERT INTO users(email, password_hash, full_name, phone, role) VALUES ($1,$2,$3,$4,$5) RETURNING id, email, full_name, phone, role`,
      [body.email.toLowerCase().trim(), passwordHash, body.fullName.trim(), body.phone || null, body.role]
    );
    const u = result.rows[0];
    const accessToken = signAccessToken({ id: u.id, email: u.email, role: u.role as UserRole, fullName: u.full_name });
    const refreshToken = signRefreshToken({ id: u.id, email: u.email, role: u.role as UserRole, fullName: u.full_name });
    await pool.query(`INSERT INTO refresh_tokens(user_id, token_hash, expires_at) VALUES ($1,$2,NOW() + INTERVAL '7 days')`, [u.id, hashToken(refreshToken)]);
    await recordAudit({ actorId: u.id, actorRole: u.role, action: 'USER_REGISTERED', entityType: 'USER', entityId: u.id, requestId: req.requestId });
    res.status(201).json({ data: { user: { id: u.id, email: u.email, fullName: u.full_name, role: u.role }, accessToken, refreshToken } });
  } catch (err) { next(err); }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const result = await pool.query('SELECT id, email, password_hash, full_name, role, is_active FROM users WHERE email = $1', [body.email.toLowerCase().trim()]);
    if (!result.rowCount) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    const u = result.rows[0];
    if (!u.is_active) throw new AppError(403, 'ACCOUNT_DISABLED', 'User account is disabled.');
    if (!(await bcrypt.compare(body.password, u.password_hash))) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    const accessToken = signAccessToken({ id: u.id, email: u.email, role: u.role as UserRole, fullName: u.full_name });
    const refreshToken = signRefreshToken({ id: u.id, email: u.email, role: u.role as UserRole, fullName: u.full_name });
    await pool.query(`INSERT INTO refresh_tokens(user_id, token_hash, expires_at) VALUES ($1,$2,NOW() + INTERVAL '7 days')`, [u.id, hashToken(refreshToken)]);
    res.json({ data: { user: { id: u.id, email: u.email, fullName: u.full_name, role: u.role }, accessToken, refreshToken } });
  } catch (err) { next(err); }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string().min(10) }).parse(req.body);
    let payload: JwtUserPayload;
    try { payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtUserPayload; }
    catch { throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.'); }
    const stored = await pool.query('SELECT id, revoked_at, expires_at FROM refresh_tokens WHERE token_hash = $1 AND user_id = $2', [hashToken(refreshToken), payload.sub]);
    if (!stored.rowCount || stored.rows[0].revoked_at || new Date(stored.rows[0].expires_at) < new Date()) throw new AppError(401, 'REFRESH_TOKEN_REVOKED', 'Refresh token has been revoked or expired.');
    await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1', [stored.rows[0].id]);
    const userRes = await pool.query('SELECT id, email, full_name, role FROM users WHERE id = $1', [payload.sub]);
    if (!userRes.rowCount) throw new AppError(401, 'USER_NOT_FOUND', 'User account no longer exists.');
    const u = userRes.rows[0];
    const nextAccess = signAccessToken({ id: u.id, email: u.email, role: u.role, fullName: u.full_name });
    const nextRefresh = signRefreshToken({ id: u.id, email: u.email, role: u.role, fullName: u.full_name });
    await pool.query(`INSERT INTO refresh_tokens(user_id, token_hash, expires_at) VALUES ($1,$2,NOW() + INTERVAL '7 days')`, [u.id, hashToken(nextRefresh)]);
    res.json({ data: { accessToken: nextAccess, refreshToken: nextRefresh } });
  } catch (err) { next(err); }
});

authRouter.post('/logout', authenticate, async (req, res, next) => {
  try {
    const rt = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : null;
    if (rt) await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND user_id = $2', [hashToken(rt), req.user!.id]);
    else await pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL', [req.user!.id]);
    res.json({ data: { revoked: true } });
  } catch (err) { next(err); }
});

authRouter.get('/me', authenticate, (req, res) => { res.json({ data: { user: req.user } }); });
