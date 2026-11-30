import { UserRole } from './auth';

export interface AccessActor { id: string; role: UserRole; }
export interface LeaseResource { owner_id: string; tenant_id: string; broker_id?: string | null; }
export interface DocumentResource {
  owner_user_id: string; lease_owner_id?: string | null; lease_tenant_id?: string | null;
  property_owner_id?: string | null; property_facility_manager_id?: string | null;
  document_type: string; is_confidential: boolean;
}

export function canManageProperty(actor: AccessActor, property: { owner_id: string }): boolean {
  if (actor.role === 'ADMIN') return true;
  return actor.role === 'OWNER' && property.owner_id === actor.id;
}

export function canAccessLease(actor: AccessActor, lease: LeaseResource): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role === 'OWNER') return lease.owner_id === actor.id;
  if (actor.role === 'ACTIVE_TENANT' || actor.role === 'PROSPECTIVE_TENANT') return lease.tenant_id === actor.id;
  if (actor.role === 'BROKER') return lease.broker_id === actor.id;
  return false;
}

export function canAccessDocument(actor: AccessActor, doc: DocumentResource): boolean {
  if (actor.role === 'ADMIN') return true;
  if (doc.owner_user_id === actor.id) return true;
  if (doc.lease_owner_id && doc.lease_owner_id === actor.id) return true;
  if (doc.property_owner_id && doc.property_owner_id === actor.id) return true;
  if (doc.lease_tenant_id && doc.lease_tenant_id === actor.id) return doc.document_type !== 'TITLE_DEED';
  if (actor.role === 'FACILITY_MANAGER' && doc.property_facility_manager_id === actor.id) {
    return doc.document_type === 'INSPECTION_REPORT' || doc.document_type === 'MAINTENANCE_INVOICE';
  }
  return false;
}

export function canUpdateMaintenance(actor: AccessActor, rec: { property_owner_id: string; assigned_to?: string | null; property_facility_manager_id?: string | null }): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role === 'OWNER') return rec.property_owner_id === actor.id;
  if (actor.role === 'FACILITY_MANAGER') return rec.assigned_to === actor.id || rec.property_facility_manager_id === actor.id;
  return false;
}
