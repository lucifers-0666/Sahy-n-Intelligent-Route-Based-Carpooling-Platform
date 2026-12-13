export type AdminRole =
  | 'super_admin'
  | 'operations_admin'
  | 'verification_admin'
  | 'safety_officer'
  | 'support_admin'
  | 'finance_admin'
  | 'readonly_auditor'
  | 'custom'
  | 'admin'
  | 'support_lead';

export type AdminCapability =
  | 'MANAGE_PLATFORM_SETTINGS'
  | 'MANAGE_FORCE_REFUNDS'
  | 'MANAGE_SOS_INCIDENTS'
  | 'MANAGE_DRIVER_SUSPENSION'
  | 'VIEW_DISPUTES'
  | 'MANAGE_VERIFICATIONS'
  | 'MANAGE_RIDES'
  | 'VIEW_AUDIT_LOGS'
  | 'VIEW_SYSTEM_HEALTH'
  | 'MANAGE_TICKETS'
  | 'MANAGE_STAFF_ROLES';

const FALLBACK_ROLE_PERMISSIONS: Record<string, string[]> = {
  super_admin: ['*'],
  operations_admin: [
    'users.read', 'users.restrict', 'users.reactivate', 'users.pii.reveal',
    'drivers.read', 'drivers.verify', 'drivers.reject',
    'vehicles.read', 'vehicles.verify',
    'rides.read', 'rides.moderate', 'rides.cancel',
    'bookings.read', 'bookings.cancel', 'bookings.refund.request', 'bookings.refund.approve',
    'safety.read', 'safety.resolve', 'safety.broadcast',
    'fraud.read', 'fraud.review', 'appeals.review',
    'disputes.read', 'disputes.resolve',
    'tickets.read', 'tickets.assign', 'tickets.reply', 'tickets.resolve',
    'finance.read', 'analytics.read', 'reports.export',
    'audit.read', 'settings.read', 'system.health.read', 'announcements.publish',
  ],
  admin: [
    'users.read', 'users.restrict', 'users.reactivate', 'users.pii.reveal',
    'drivers.read', 'drivers.verify', 'drivers.reject',
    'vehicles.read', 'vehicles.verify',
    'rides.read', 'rides.moderate', 'rides.cancel',
    'bookings.read', 'bookings.cancel', 'bookings.refund.request', 'bookings.refund.approve',
    'safety.read', 'safety.resolve', 'safety.broadcast',
    'fraud.read', 'fraud.review', 'appeals.review',
    'disputes.read', 'disputes.resolve',
    'tickets.read', 'tickets.assign', 'tickets.reply', 'tickets.resolve',
    'finance.read', 'analytics.read', 'reports.export',
    'audit.read', 'settings.read', 'settings.update', 'system.health.read', 'announcements.publish',
  ],
  verification_admin: [
    'users.read', 'drivers.read', 'drivers.verify', 'drivers.reject',
    'vehicles.read', 'vehicles.verify', 'rides.read', 'analytics.read',
  ],
  safety_officer: [
    'users.read', 'users.restrict', 'users.reactivate', 'users.pii.reveal',
    'drivers.read', 'vehicles.read', 'rides.read', 'rides.moderate', 'rides.cancel',
    'bookings.read', 'bookings.cancel', 'bookings.refund.request', 'bookings.refund.approve',
    'safety.read', 'safety.resolve', 'safety.broadcast',
    'fraud.read', 'fraud.review', 'appeals.review',
    'disputes.read', 'disputes.resolve', 'tickets.read', 'analytics.read', 'audit.read', 'settings.read',
  ],
  support_admin: [
    'users.read', 'drivers.read', 'rides.read', 'bookings.read', 'bookings.refund.request',
    'disputes.read', 'disputes.resolve', 'tickets.read', 'tickets.assign', 'tickets.reply', 'tickets.resolve',
    'analytics.read',
  ],
  support_lead: [
    'users.read', 'drivers.read', 'rides.read', 'bookings.read', 'bookings.refund.request',
    'disputes.read', 'disputes.resolve', 'tickets.read', 'tickets.assign', 'tickets.reply', 'tickets.resolve',
    'analytics.read',
  ],
  finance_admin: [
    'users.read', 'bookings.read', 'bookings.refund.request', 'bookings.refund.approve',
    'disputes.read', 'finance.read', 'finance.reconcile', 'analytics.read', 'reports.export',
  ],
  readonly_auditor: [
    'users.read', 'drivers.read', 'vehicles.read', 'rides.read', 'bookings.read',
    'safety.read', 'fraud.read', 'disputes.read', 'tickets.read', 'finance.read',
    'analytics.read', 'audit.read', 'settings.read', 'system.health.read',
  ],
};

export function hasPermission(
  permission: string,
  effectivePermissions?: string[] | null,
  role?: string | null
): boolean {
  if (effectivePermissions && Array.isArray(effectivePermissions)) {
    return effectivePermissions.includes('*') || effectivePermissions.includes(permission);
  }
  if (!role) return false;
  const fallback = FALLBACK_ROLE_PERMISSIONS[role.toLowerCase().trim()] || [];
  return fallback.includes('*') || fallback.includes(permission);
}

export function hasCapability(
  role: string | undefined | null,
  capability: AdminCapability,
  effectivePermissions?: string[] | null
): boolean {
  const map: Record<AdminCapability, string> = {
    MANAGE_PLATFORM_SETTINGS: 'settings.update',
    MANAGE_FORCE_REFUNDS: 'bookings.refund.approve',
    MANAGE_SOS_INCIDENTS: 'safety.read',
    MANAGE_DRIVER_SUSPENSION: 'users.restrict',
    VIEW_DISPUTES: 'disputes.read',
    MANAGE_VERIFICATIONS: 'drivers.verify',
    MANAGE_RIDES: 'rides.moderate',
    VIEW_AUDIT_LOGS: 'audit.read',
    VIEW_SYSTEM_HEALTH: 'system.health.read',
    MANAGE_TICKETS: 'tickets.read',
    MANAGE_STAFF_ROLES: 'staff.read',
  };
  return hasPermission(map[capability], effectivePermissions, role);
}

const TAB_PERMISSION_MAP: Record<string, string[]> = {
  overview: ['analytics.read'],
  users: ['users.read'],
  verifications: ['drivers.read'],
  vehicles: ['vehicles.read'],
  rides: ['rides.read'],
  bookings: ['bookings.read'],
  safety: ['safety.read', 'fraud.read', 'appeals.review'],
  disputes: ['disputes.read'],
  fraud: ['fraud.read'],
  reports: ['safety.read'],
  tickets: ['tickets.read'],
  monetization: ['finance.read'],
  announcements: ['announcements.publish'],
  'service-areas': ['settings.read'],
  staff: ['staff.read'],
  roles: ['roles.read'],
  audit: ['audit.read'],
  platform: ['settings.read'],
  settings: ['system.health.read'],
  operational: ['system.health.read'],
  profile: [],
};

export function isTabAuthorized(
  tabKey: string,
  role: string | undefined | null,
  effectivePermissions?: string[] | null
): boolean {
  if (!role) return false;
  if (tabKey === 'profile') return true;
  const required = TAB_PERMISSION_MAP[tabKey];
  if (!required) return false;
  if (required.length === 0) return true;
  return required.some((perm) => hasPermission(perm, effectivePermissions, role));
}
