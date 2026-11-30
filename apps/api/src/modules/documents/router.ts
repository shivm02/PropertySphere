import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool';
import { authenticate } from '../../middleware/auth';
import { canAccessDocument } from '../../middleware/authorize';
import { AppError } from '../../middleware/errorHandler';
import { createPresignedStorageUrl, uploadObjectToStorage } from '../integrations/service';
import { recordAudit } from '../audit';

export const documentsRouter = Router();

documentsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const rows = await pool.query(
      `SELECT d.*, l.owner_id AS lease_owner_id, l.tenant_id AS lease_tenant_id, p.owner_id AS property_owner_id, p.facility_manager_id AS property_facility_manager_id, p.name AS property_name
       FROM documents d LEFT JOIN leases l ON l.id = d.lease_id LEFT JOIN properties p ON p.id = d.property_id ORDER BY d.created_at DESC`
    );
    res.json({ data: rows.rows.filter((doc) => canAccessDocument(req.user!, doc)) });
  } catch (err) { next(err); }
});

documentsRouter.post('/', authenticate, async (req, res, next) => {
  try {
    const body = z.object({ propertyId: z.string().uuid().optional(), leaseId: z.string().uuid().optional(), documentType: z.enum(['LEASE_AGREEMENT','KYC_ID','INSPECTION_REPORT','RECEIPT','TITLE_DEED','MAINTENANCE_INVOICE']), fileName: z.string().min(3).max(160), contentType: z.string().default('text/plain'), contentBase64: z.string().min(4) }).parse(req.body);
    const contentBuffer = Buffer.from(body.contentBase64, 'base64');
    if (contentBuffer.length > 5 * 1024 * 1024) throw new AppError(413, 'FILE_TOO_LARGE', 'Maximum document size is 5MB.');
    const storageKey = `${body.documentType.toLowerCase()}/${crypto.randomUUID()}-${body.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const uploaded = await uploadObjectToStorage('private-docs', storageKey, contentBuffer, body.contentType);
    const result = await pool.query(
      `INSERT INTO documents(owner_user_id, property_id, lease_id, document_type, file_name, content_type, size_bytes, storage_bucket, storage_key, sha256_checksum)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'private-docs',$8,$9) RETURNING *`,
      [req.user!.id, body.propertyId || null, body.leaseId || null, body.documentType, body.fileName, body.contentType, uploaded.size, storageKey, uploaded.sha256]
    );
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'DOCUMENT_UPLOADED', entityType: 'DOCUMENT', entityId: result.rows[0].id, requestId: req.requestId });
    res.status(201).json({ data: result.rows[0] });
  } catch (err) { next(err); }
});

documentsRouter.get('/:id/access-url', authenticate, async (req, res, next) => {
  try {
    const resDoc = await pool.query(`SELECT d.*, l.owner_id AS lease_owner_id, l.tenant_id AS lease_tenant_id, p.owner_id AS property_owner_id, p.facility_manager_id AS property_facility_manager_id FROM documents d LEFT JOIN leases l ON l.id = d.lease_id LEFT JOIN properties p ON p.id = d.property_id WHERE d.id = $1`, [req.params.id]);
    if (!resDoc.rowCount) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    const doc = resDoc.rows[0];
    if (!canAccessDocument(req.user!, doc)) {
      await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'DOCUMENT_ACCESS_DENIED', entityType: 'DOCUMENT', entityId: doc.id, requestId: req.requestId });
      throw new AppError(403, 'DOCUMENT_ACCESS_DENIED', 'You are not authorized to access this confidential document.');
    }
    const signed = createPresignedStorageUrl(doc.storage_bucket, doc.storage_key, req.user!.id, 180);
    await recordAudit({ actorId: req.user!.id, actorRole: req.user!.role, action: 'DOCUMENT_PRESIGNED_ISSUED', entityType: 'DOCUMENT', entityId: doc.id, requestId: req.requestId });
    res.json({ data: { documentId: doc.id, fileName: doc.file_name, ...signed } });
  } catch (err) { next(err); }
});
