const express = require('express');
const router = express.Router();
const { authenticate, adminAuth, requirePermission } = require('../middleware/authMiddleware');
const { maskAdminPii } = require('../middleware/piiMasking');
const { PERMISSIONS } = require('../config/permissions');
const {
  getAdminStats,
  getUsers,
  verifyDriver,
  getRides,
  moderateRide,
  getReports,
  resolveReport,
  getBookings,
  suspendDriver,
  reactivateDriver,
  getAuditLogs,
  getRevenueStats,
  getPlatformConfig,
  updatePlatformConfig,
  unmaskPii,
  forceRefundBooking,
  getDisputeCases,
  resolveDisputeCase,
  getFraudRiskSignals,
  getUserAppeals,
  reviewUserAppeal,
  broadcastCorridorAlert,
  getAdminTickets,
  getAdminTicketById,
  updateAdminTicket,
  getAdminTransactions,
  getSystemHealthTelemetry,
  getCorridorTelemetry,
  updateUserRole,
} = require('../controllers/adminController');
const {
  getMyAdminProfile,
  updateMyAdminProfile,
  changeMyAdminPassword,
  getMySessions,
  revokeMySession,
  getMyActivity,
  getStaff,
  inviteStaff,
  acceptStaffInvite,
  suspendOrReactivateStaff,
  revokeStaffSessions,
  getRolesAndPermissions,
  createCustomRole,
  updateCustomRole,
  getAdminVehicles,
  verifyAdminVehicle,
  getAdminReviews,
  moderateReview,
  getAnnouncements,
  createAnnouncement,
  publishAnnouncement,
  getServiceAreas,
  updateServiceAreas,
  globalAdminSearch,
} = require('../controllers/adminGovernanceController');

// Public staff invitation acceptance endpoint (token-protected)
router.post('/staff/accept-invite', acceptStaffInvite);

// All other admin routes require authentication and an active administrative role
router.use(authenticate, adminAuth);

// Administrator self-service profile, security & sessions
router.get('/me', getMyAdminProfile);
router.patch('/me/profile', updateMyAdminProfile);
router.post('/me/change-password', changeMyAdminPassword);
router.get('/me/sessions', getMySessions);
router.delete('/me/sessions/:sessionId', revokeMySession);
router.get('/me/activity', getMyActivity);

// Permission-aware global search
router.get('/search', globalAdminSearch);

// Core statistics & analytics
router.get('/stats', requirePermission(PERMISSIONS.ANALYTICS_READ), getAdminStats);
router.get('/revenue-stats', requirePermission(PERMISSIONS.FINANCE_READ), getRevenueStats);

// User management (PII automatically masked by default)
router.get('/users', requirePermission(PERMISSIONS.USERS_READ), maskAdminPii, getUsers);
router.patch('/users/:id/verify', requirePermission(PERMISSIONS.DRIVERS_VERIFY), verifyDriver);
router.patch('/users/:id/suspend', requirePermission(PERMISSIONS.USERS_RESTRICT), suspendDriver);
router.patch('/users/:id/reactivate', requirePermission(PERMISSIONS.USERS_REACTIVATE), reactivateDriver);
router.patch('/users/:id/role', requirePermission(PERMISSIONS.ROLES_MANAGE), updateUserRole);

// Vehicle management
router.get('/vehicles', requirePermission(PERMISSIONS.VEHICLES_READ), maskAdminPii, getAdminVehicles);
router.patch('/vehicles/:id/verify', requirePermission(PERMISSIONS.VEHICLES_VERIFY), verifyAdminVehicle);

// Review moderation
router.get('/reviews', requirePermission(PERMISSIONS.RIDES_READ), maskAdminPii, getAdminReviews);
router.patch('/reviews/:id/moderate', requirePermission(PERMISSIONS.RIDES_MODERATE), moderateReview);

// Ride management
router.get('/rides', requirePermission(PERMISSIONS.RIDES_READ), maskAdminPii, getRides);
router.patch('/rides/:id/moderate', requirePermission(PERMISSIONS.RIDES_MODERATE), moderateRide);

// Bookings & Force-Refund
router.get('/bookings', requirePermission(PERMISSIONS.BOOKINGS_READ), maskAdminPii, getBookings);
router.post('/bookings/:id/force-refund', requirePermission(PERMISSIONS.BOOKINGS_REFUND_APPROVE), forceRefundBooking);

// Disputes
router.get('/disputes', requirePermission(PERMISSIONS.DISPUTES_READ), maskAdminPii, getDisputeCases);
router.patch('/disputes/:id/resolve', requirePermission(PERMISSIONS.DISPUTES_RESOLVE), resolveDisputeCase);

// Fraud & Appeals
router.get('/fraud/signals', requirePermission(PERMISSIONS.FRAUD_READ), getFraudRiskSignals);
router.get('/appeals', requirePermission(PERMISSIONS.APPEALS_REVIEW), maskAdminPii, getUserAppeals);
router.patch('/appeals/:userId/:appealIndex', requirePermission(PERMISSIONS.APPEALS_REVIEW), reviewUserAppeal);

// Safety Reports & Emergency Corridor Broadcast
router.get('/reports', requirePermission(PERMISSIONS.SAFETY_READ), maskAdminPii, getReports);
router.patch('/reports/:id/resolve', requirePermission(PERMISSIONS.SAFETY_RESOLVE), resolveReport);
router.post('/corridor-broadcast', requirePermission(PERMISSIONS.SAFETY_BROADCAST), broadcastCorridorAlert);

// Audit logs & Unmasking PII
router.get('/audit-logs', requirePermission(PERMISSIONS.AUDIT_READ), getAuditLogs);
router.post('/audit/unmask-pii', requirePermission(PERMISSIONS.USERS_PII_REVEAL), unmaskPii);

// Persistent Platform Configuration & Service Areas
router.get('/config', requirePermission(PERMISSIONS.SETTINGS_READ), getPlatformConfig);
router.patch('/config', requirePermission(PERMISSIONS.SETTINGS_UPDATE), updatePlatformConfig);
router.get('/service-areas', requirePermission(PERMISSIONS.SETTINGS_READ), getServiceAreas);
router.put('/service-areas', requirePermission(PERMISSIONS.SETTINGS_UPDATE), updateServiceAreas);

// Support ticket queue management
router.get('/tickets', requirePermission(PERMISSIONS.TICKETS_READ), maskAdminPii, getAdminTickets);
router.get('/tickets/:id', requirePermission(PERMISSIONS.TICKETS_READ), maskAdminPii, getAdminTicketById);
router.patch('/tickets/:id', requirePermission(PERMISSIONS.TICKETS_REPLY), updateAdminTicket);

// Payment transaction reconciliation ledger
router.get('/transactions', requirePermission(PERMISSIONS.FINANCE_READ), maskAdminPii, getAdminTransactions);

// Operational Announcements
router.get('/announcements', requirePermission(PERMISSIONS.ANNOUNCEMENTS_PUBLISH), getAnnouncements);
router.post('/announcements', requirePermission(PERMISSIONS.ANNOUNCEMENTS_PUBLISH), createAnnouncement);
router.post('/announcements/:id/publish', requirePermission(PERMISSIONS.ANNOUNCEMENTS_PUBLISH), publishAnnouncement);

// Real-time subsystem operational telemetry
router.get('/system/health-telemetry', requirePermission(PERMISSIONS.SYSTEM_HEALTH_READ), getSystemHealthTelemetry);
router.get('/corridor-telemetry', requirePermission(PERMISSIONS.RIDES_READ), maskAdminPii, getCorridorTelemetry);

// Staff & Roles Governance
router.get('/staff', requirePermission(PERMISSIONS.STAFF_READ), getStaff);
router.post('/staff/invite', requirePermission(PERMISSIONS.STAFF_INVITE), inviteStaff);
router.patch('/staff/:id/suspend', requirePermission(PERMISSIONS.STAFF_SUSPEND), suspendOrReactivateStaff);
router.post('/staff/:id/revoke-sessions', requirePermission(PERMISSIONS.STAFF_UPDATE), revokeStaffSessions);
router.get('/roles', requirePermission(PERMISSIONS.ROLES_READ), getRolesAndPermissions);
router.post('/roles', requirePermission(PERMISSIONS.ROLES_MANAGE), createCustomRole);
router.patch('/roles/:id', requirePermission(PERMISSIONS.ROLES_MANAGE), updateCustomRole);

module.exports = router;
