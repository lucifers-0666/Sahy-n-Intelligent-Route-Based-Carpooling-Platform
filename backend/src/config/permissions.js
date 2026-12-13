/**
 * Centralized Permission Registry & Role Templates for Sahyān Administration.
 *
 * Backend authorization is authoritative. Unknown permissions are denied by default.
 * Legacy roles ('admin', 'support_lead', 'safety_officer', 'super_admin') are safely
 * mapped without silently promoting legacy 'admin' to 'super_admin'.
 */

const PERMISSIONS = Object.freeze({
  // Users
  USERS_READ: 'users.read',
  USERS_RESTRICT: 'users.restrict',
  USERS_REACTIVATE: 'users.reactivate',
  USERS_PII_REVEAL: 'users.pii.reveal',

  // Drivers & Vehicles
  DRIVERS_READ: 'drivers.read',
  DRIVERS_VERIFY: 'drivers.verify',
  DRIVERS_REJECT: 'drivers.reject',
  VEHICLES_READ: 'vehicles.read',
  VEHICLES_VERIFY: 'vehicles.verify',

  // Rides & Bookings
  RIDES_READ: 'rides.read',
  RIDES_MODERATE: 'rides.moderate',
  RIDES_CANCEL: 'rides.cancel',
  BOOKINGS_READ: 'bookings.read',
  BOOKINGS_CANCEL: 'bookings.cancel',
  BOOKINGS_REFUND_REQUEST: 'bookings.refund.request',
  BOOKINGS_REFUND_APPROVE: 'bookings.refund.approve',

  // Trust & Safety
  SAFETY_READ: 'safety.read',
  SAFETY_RESOLVE: 'safety.resolve',
  SAFETY_BROADCAST: 'safety.broadcast',
  FRAUD_READ: 'fraud.read',
  FRAUD_REVIEW: 'fraud.review',
  APPEALS_REVIEW: 'appeals.review',
  DISPUTES_READ: 'disputes.read',
  DISPUTES_RESOLVE: 'disputes.resolve',

  // Support
  TICKETS_READ: 'tickets.read',
  TICKETS_ASSIGN: 'tickets.assign',
  TICKETS_REPLY: 'tickets.reply',
  TICKETS_RESOLVE: 'tickets.resolve',

  // Finance & Analytics
  FINANCE_READ: 'finance.read',
  FINANCE_RECONCILE: 'finance.reconcile',
  ANALYTICS_READ: 'analytics.read',
  REPORTS_EXPORT: 'reports.export',

  // Administration
  STAFF_READ: 'staff.read',
  STAFF_INVITE: 'staff.invite',
  STAFF_UPDATE: 'staff.update',
  STAFF_SUSPEND: 'staff.suspend',
  ROLES_READ: 'roles.read',
  ROLES_MANAGE: 'roles.manage',
  SETTINGS_READ: 'settings.read',
  SETTINGS_UPDATE: 'settings.update',
  AUDIT_READ: 'audit.read',
  SYSTEM_HEALTH_READ: 'system.health.read',
  ANNOUNCEMENTS_PUBLISH: 'announcements.publish',
});

const ALL_PERMISSIONS = Object.freeze(Object.values(PERMISSIONS));
const VALID_PERMISSION_SET = new Set(ALL_PERMISSIONS);

const ADMIN_ROLES = Object.freeze([
  'super_admin',
  'operations_admin',
  'verification_admin',
  'safety_officer',
  'support_admin',
  'finance_admin',
  'readonly_auditor',
  'custom',
  // Legacy roles preserved safely for backward compatibility
  'admin',
  'support_lead',
]);

const ROLE_TEMPLATES = Object.freeze({
  super_admin: {
    label: 'Super Admin',
    description: 'Full platform governance, staff invitations, role management, and security controls.',
    permissions: [...ALL_PERMISSIONS],
  },
  operations_admin: {
    label: 'Operations Admin',
    description: 'Manages users, drivers, vehicles, rides, bookings, safety, support, and analytics.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_RESTRICT,
      PERMISSIONS.USERS_REACTIVATE,
      PERMISSIONS.USERS_PII_REVEAL,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.DRIVERS_VERIFY,
      PERMISSIONS.DRIVERS_REJECT,
      PERMISSIONS.VEHICLES_READ,
      PERMISSIONS.VEHICLES_VERIFY,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.RIDES_MODERATE,
      PERMISSIONS.RIDES_CANCEL,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_CANCEL,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.BOOKINGS_REFUND_APPROVE,
      PERMISSIONS.SAFETY_READ,
      PERMISSIONS.SAFETY_RESOLVE,
      PERMISSIONS.SAFETY_BROADCAST,
      PERMISSIONS.FRAUD_READ,
      PERMISSIONS.FRAUD_REVIEW,
      PERMISSIONS.APPEALS_REVIEW,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.DISPUTES_RESOLVE,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.TICKETS_ASSIGN,
      PERMISSIONS.TICKETS_REPLY,
      PERMISSIONS.TICKETS_RESOLVE,
      PERMISSIONS.FINANCE_READ,
      PERMISSIONS.ANALYTICS_READ,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.AUDIT_READ,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SYSTEM_HEALTH_READ,
      PERMISSIONS.ANNOUNCEMENTS_PUBLISH,
    ],
  },
  // Legacy 'admin' maps to operations_admin (never silently promoted to super_admin)
  admin: {
    label: 'Operations Admin (Legacy)',
    description: 'Legacy administrator role mapped to Operations Admin scope (no staff/role governance).',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_RESTRICT,
      PERMISSIONS.USERS_REACTIVATE,
      PERMISSIONS.USERS_PII_REVEAL,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.DRIVERS_VERIFY,
      PERMISSIONS.DRIVERS_REJECT,
      PERMISSIONS.VEHICLES_READ,
      PERMISSIONS.VEHICLES_VERIFY,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.RIDES_MODERATE,
      PERMISSIONS.RIDES_CANCEL,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_CANCEL,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.BOOKINGS_REFUND_APPROVE,
      PERMISSIONS.SAFETY_READ,
      PERMISSIONS.SAFETY_RESOLVE,
      PERMISSIONS.SAFETY_BROADCAST,
      PERMISSIONS.FRAUD_READ,
      PERMISSIONS.FRAUD_REVIEW,
      PERMISSIONS.APPEALS_REVIEW,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.DISPUTES_RESOLVE,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.TICKETS_ASSIGN,
      PERMISSIONS.TICKETS_REPLY,
      PERMISSIONS.TICKETS_RESOLVE,
      PERMISSIONS.FINANCE_READ,
      PERMISSIONS.ANALYTICS_READ,
      PERMISSIONS.REPORTS_EXPORT,
      PERMISSIONS.AUDIT_READ,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SETTINGS_UPDATE,
      PERMISSIONS.SYSTEM_HEALTH_READ,
      PERMISSIONS.ANNOUNCEMENTS_PUBLISH,
    ],
  },
  verification_admin: {
    label: 'Verification Admin',
    description: 'Reviews driver KYC documents, driving licenses, and vehicle registrations.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.DRIVERS_VERIFY,
      PERMISSIONS.DRIVERS_REJECT,
      PERMISSIONS.VEHICLES_READ,
      PERMISSIONS.VEHICLES_VERIFY,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.ANALYTICS_READ,
    ],
  },
  safety_officer: {
    label: 'Safety Officer',
    description: 'Handles SOS incidents, safety reports, fraud signals, appeals, and emergency broadcasts.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.USERS_RESTRICT,
      PERMISSIONS.USERS_REACTIVATE,
      PERMISSIONS.USERS_PII_REVEAL,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.VEHICLES_READ,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.RIDES_MODERATE,
      PERMISSIONS.RIDES_CANCEL,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_CANCEL,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.BOOKINGS_REFUND_APPROVE,
      PERMISSIONS.SAFETY_READ,
      PERMISSIONS.SAFETY_RESOLVE,
      PERMISSIONS.SAFETY_BROADCAST,
      PERMISSIONS.FRAUD_READ,
      PERMISSIONS.FRAUD_REVIEW,
      PERMISSIONS.APPEALS_REVIEW,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.DISPUTES_RESOLVE,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.ANALYTICS_READ,
      PERMISSIONS.AUDIT_READ,
      PERMISSIONS.SETTINGS_READ,
    ],
  },
  support_admin: {
    label: 'Support Admin',
    description: 'Manages customer support inbox, ticket replies, and booking disputes.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.DISPUTES_RESOLVE,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.TICKETS_ASSIGN,
      PERMISSIONS.TICKETS_REPLY,
      PERMISSIONS.TICKETS_RESOLVE,
      PERMISSIONS.ANALYTICS_READ,
    ],
  },
  // Legacy 'support_lead' maps cleanly to support_admin (no SOS emergency channel access)
  support_lead: {
    label: 'Support Admin (Legacy)',
    description: 'Legacy support lead role mapped to Support Admin scope.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.DISPUTES_RESOLVE,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.TICKETS_ASSIGN,
      PERMISSIONS.TICKETS_REPLY,
      PERMISSIONS.TICKETS_RESOLVE,
      PERMISSIONS.ANALYTICS_READ,
    ],
  },
  finance_admin: {
    label: 'Finance Admin',
    description: 'Manages cost-sharing ledger, transaction reconciliation, and refund approvals.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.BOOKINGS_REFUND_REQUEST,
      PERMISSIONS.BOOKINGS_REFUND_APPROVE,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.FINANCE_READ,
      PERMISSIONS.FINANCE_RECONCILE,
      PERMISSIONS.ANALYTICS_READ,
      PERMISSIONS.REPORTS_EXPORT,
    ],
  },
  readonly_auditor: {
    label: 'Read-only Auditor',
    description: 'Inspects operational metrics, audit logs, and system health without mutating state.',
    permissions: [
      PERMISSIONS.USERS_READ,
      PERMISSIONS.DRIVERS_READ,
      PERMISSIONS.VEHICLES_READ,
      PERMISSIONS.RIDES_READ,
      PERMISSIONS.BOOKINGS_READ,
      PERMISSIONS.SAFETY_READ,
      PERMISSIONS.FRAUD_READ,
      PERMISSIONS.DISPUTES_READ,
      PERMISSIONS.TICKETS_READ,
      PERMISSIONS.FINANCE_READ,
      PERMISSIONS.ANALYTICS_READ,
      PERMISSIONS.AUDIT_READ,
      PERMISSIONS.SETTINGS_READ,
      PERMISSIONS.SYSTEM_HEALTH_READ,
    ],
  },
});

/**
 * Resolves effective permissions for a user document (or populated customRole).
 * Unknown permissions are stripped so invalid strings never grant access.
 */
function resolveEffectivePermissions(user) {
  if (!user || user.accountStatus === 'suspended') {
    return [];
  }

  let perms = [];

  if (user.role === 'custom' && user.customRole && Array.isArray(user.customRole.permissions)) {
    perms = user.customRole.permissions;
  } else if (ROLE_TEMPLATES[user.role]) {
    perms = ROLE_TEMPLATES[user.role].permissions;
  }

  return Array.from(new Set(perms.filter((p) => VALID_PERMISSION_SET.has(p))));
}

function hasPermission(user, permission) {
  if (!permission || !VALID_PERMISSION_SET.has(permission)) {
    return false;
  }
  const effective = resolveEffectivePermissions(user);
  return effective.includes(permission);
}

function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

module.exports = {
  PERMISSIONS,
  ALL_PERMISSIONS,
  VALID_PERMISSION_SET,
  ADMIN_ROLES,
  ROLE_TEMPLATES,
  resolveEffectivePermissions,
  hasPermission,
  isAdminRole,
};
