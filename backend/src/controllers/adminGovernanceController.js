const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Role = require('../models/Role');
const StaffInvitation = require('../models/StaffInvitation');
const Vehicle = require('../models/Vehicle');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const Ticket = require('../models/Ticket');
const Review = require('../models/Review');
const Announcement = require('../models/Announcement');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const PlatformConfig = require('../models/PlatformConfig');
const fcmService = require('../services/fcmService');
const socketService = require('../services/socketService');
const {
  PERMISSIONS,
  ALL_PERMISSIONS,
  VALID_PERMISSION_SET,
  ADMIN_ROLES,
  ROLE_TEMPLATES,
  resolveEffectivePermissions,
  hasPermission,
} = require('../config/permissions');

/**
 * GET /api/v1/admin/me
 */
exports.getMyAdminProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('customRole');
    const effectivePermissions = resolveEffectivePermissions(user);
    return res.status(200).json({
      success: true,
      data: {
        user: user.toJSON(),
        effectivePermissions,
        roleLabel:
          user.role === 'custom' && user.customRole
            ? user.customRole.name
            : ROLE_TEMPLATES[user.role]?.label || user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/admin/me/profile
 * Allows editing display name/city/notification preferences only (never role or permissions).
 */
exports.updateMyAdminProfile = async (req, res, next) => {
  try {
    const { name, bio, city, notifications } = req.body;
    const user = await User.findById(req.user._id).populate('customRole');
    if (name && typeof name === 'string' && name.trim().length >= 2) {
      user.name = name.trim();
    }
    if (typeof bio === 'string') {
      user.bio = bio.trim().slice(0, 140);
    }
    if (typeof city === 'string' && city.trim()) {
      user.city = city.trim();
    }
    if (typeof notifications === 'boolean') {
      if (!user.preferences) user.preferences = {};
      user.preferences.notifications = notifications;
    }
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Administrator profile updated.',
      data: { user: user.toJSON(), effectivePermissions: resolveEffectivePermissions(user) },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/me/change-password
 */
exports.changeMyAdminPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }
    if (
      newPassword.length < 8 ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}\[\]:;"'<>,.~`|\\])/.test(newPassword)
    ) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (user.staffSecurity) {
      user.staffSecurity.mustChangePassword = false;
    }
    await user.save();

    await AuditLog.create({
      action: 'PASSWORD_CHANGED',
      admin: user._id,
      actorRole: user.role,
      targetUser: user._id,
      reason: 'Administrator changed account password',
    });

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/reviews
 */
exports.getAdminReviews = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [reviews, total] = await Promise.all([
      Review.find({})
        .populate('reviewer', 'name email')
        .populate('reviewee', 'name email rating')
        .populate('ride', 'origin.name destination.name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Review.countDocuments({}),
    ]);
    return res.status(200).json({
      success: true,
      data: {
        reviews,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/admin/reviews/:id/moderate
 * Hides/removes a review and recalculates affected user's genuine rating.
 */
exports.moderateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    if (!['hide', 'restore'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be "hide" or "restore".' });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ success: false, message: 'A moderation reason is required.' });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    review.isHidden = action === 'hide';
    await review.save();

    const visibleReviews = await Review.find({ reviewee: review.reviewee, isHidden: { $ne: true } }).select('rating');
    if (visibleReviews.length === 0) {
      await User.updateOne({ _id: review.reviewee }, { $set: { 'rating.average': null, 'rating.count': 0 } });
    } else {
      const avg = visibleReviews.reduce((s, r) => s + r.rating, 0) / visibleReviews.length;
      await User.updateOne(
        { _id: review.reviewee },
        { $set: { 'rating.average': Math.round(avg * 10) / 10, 'rating.count': visibleReviews.length } }
      );
    }

    await AuditLog.create({
      action: 'RIDE_MODERATED',
      admin: req.user._id,
      actorRole: req.user.role,
      targetUser: review.reviewee,
      reason: `Review ${action}: ${reason.trim()}`,
      metadata: { reviewId: review._id },
    });

    return res.status(200).json({ success: true, data: { review } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/me/sessions
 */
exports.getMySessions = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('staffSecurity.activeSessions lastLoginAt');
    const sessions = (user?.staffSecurity?.activeSessions || [])
      .filter((s) => !s.revokedAt)
      .map((s) => ({
        sessionId: s.sessionId,
        userAgent: s.userAgent,
        ip: s.ip,
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        current: req.sessionId === s.sessionId,
      }));
    return res.status(200).json({ success: true, data: { sessions } });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/admin/me/sessions/:sessionId
 */
exports.revokeMySession = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    await User.updateOne(
      { _id: req.user._id, 'staffSecurity.activeSessions.sessionId': sessionId },
      { $set: { 'staffSecurity.activeSessions.$.revokedAt': new Date() } }
    );
    await AuditLog.create({
      action: 'SESSION_REVOKED',
      admin: req.user._id,
      actorRole: req.user.role,
      targetUser: req.user._id,
      reason: 'Administrator revoked active session',
      metadata: { sessionId },
    });
    return res.status(200).json({ success: true, message: 'Session revoked.' });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/me/activity
 */
exports.getMyActivity = async (req, res, next) => {
  try {
    const logs = await AuditLog.find({ admin: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('targetUser', 'name email');
    return res.status(200).json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/staff
 */
exports.getStaff = async (req, res, next) => {
  try {
    const staffRoles = ADMIN_ROLES;
    const staff = await User.find({ role: { $in: staffRoles } })
      .populate('customRole', 'name slug permissions')
      .sort({ createdAt: -1 })
      .select('name email phone role customRole accountStatus lastLoginAt staffSecurity.mfaEnabled staffSecurity.activeSessions createdAt');

    const invitations = await StaffInvitation.find({ acceptedAt: null, revokedAt: null })
      .populate('invitedBy', 'name email')
      .populate('customRole', 'name slug')
      .sort({ createdAt: -1 })
      .select('-tokenHash');

    const mappedStaff = staff.map((s) => ({
      ...s.toJSON(),
      effectivePermissions: resolveEffectivePermissions(s),
      activeSessionCount: (s.staffSecurity?.activeSessions || []).filter((x) => !x.revokedAt).length,
    }));

    return res.status(200).json({
      success: true,
      data: { staff: mappedStaff, invitations },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/staff/invite
 */
exports.inviteStaff = async (req, res, next) => {
  try {
    const { email, name, role, customRoleId } = req.body;
    if (!email || !name || !role) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and role are required for staff invitations.',
      });
    }

    const allowedInviteRoles = [
      'super_admin',
      'operations_admin',
      'verification_admin',
      'safety_officer',
      'support_admin',
      'finance_admin',
      'readonly_auditor',
      'custom',
    ];
    if (!allowedInviteRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid staff role. Allowed: ${allowedInviteRoles.join(', ')}`,
      });
    }

    let customRole = null;
    if (role === 'custom') {
      if (!customRoleId) {
        return res.status(400).json({
          success: false,
          message: 'customRoleId is required when inviting with custom role.',
        });
      }
      customRole = await Role.findById(customRoleId);
      if (!customRole) {
        return res.status(404).json({ success: false, message: 'Custom role not found.' });
      }
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A user with this email already exists.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const invitation = await StaffInvitation.create({
      email: email.toLowerCase().trim(),
      name: name.trim(),
      role,
      customRole: customRole ? customRole._id : null,
      tokenHash,
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      invitedBy: req.user._id,
    });

    await AuditLog.create({
      action: 'STAFF_INVITED',
      admin: req.user._id,
      actorRole: req.user.role,
      reason: `Invited ${email.toLowerCase().trim()} as ${role}`,
      metadata: { invitationId: invitation._id, role, email: invitation.email },
    });

    return res.status(201).json({
      success: true,
      message: 'Staff invitation created.',
      data: {
        invitation: {
          _id: invitation._id,
          email: invitation.email,
          name: invitation.name,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
        },
        inviteToken: rawToken,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/staff/accept-invite (Public endpoint for invited staff onboarding)
 */
exports.acceptStaffInvite = async (req, res, next) => {
  try {
    const { token, password, phone } = req.body;
    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: 'Invitation token and password are required.',
      });
    }
    if (
      password.length < 8 ||
      !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}\[\]:;"'<>,.~`|\\])/.test(password)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const invite = await StaffInvitation.findOne({
      tokenHash,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!invite) {
      return res.status(400).json({
        success: false,
        message: 'Invitation token is invalid or has expired.',
      });
    }

    const user = await User.create({
      name: invite.name,
      email: invite.email,
      phone: phone ? String(phone).trim() : undefined,
      password,
      role: invite.role,
      customRole: invite.customRole,
      isVerified: true,
      accountStatus: 'active',
      authProvider: 'local',
      staffSecurity: {
        invitedBy: invite.invitedBy,
        invitedAt: invite.createdAt,
      },
    });

    invite.acceptedAt = new Date();
    await invite.save();

    return res.status(201).json({
      success: true,
      message: 'Staff account activated. You may now sign in.',
      data: { user: user.toJSON() },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/admin/staff/:id/suspend
 */
exports.suspendOrReactivateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be "active" or "suspended".',
      });
    }
    if (id.toString() === req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Security constraint: Cannot suspend or reactivate your own administrative account.',
      });
    }
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'A reason is required when changing staff account status.',
      });
    }

    const target = await User.findById(id);
    if (!target || !ADMIN_ROLES.includes(target.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found.' });
    }

    if (target.role === 'super_admin' && status === 'suspended') {
      const activeSuperCount = await User.countDocuments({
        role: 'super_admin',
        accountStatus: { $ne: 'suspended' },
      });
      if (activeSuperCount <= 1) {
        return res.status(409).json({
          success: false,
          message: 'Security constraint: Cannot suspend the last active Super Admin.',
        });
      }
    }

    const previousStatus = target.accountStatus;
    target.accountStatus = status;
    target.suspensionReason = status === 'suspended' ? reason.trim() : '';
    target.suspendedAt = status === 'suspended' ? new Date() : null;
    target.suspendedBy = status === 'suspended' ? req.user._id : null;
    target.tokenVersion = (target.tokenVersion || 0) + 1;
    if (target.staffSecurity && Array.isArray(target.staffSecurity.activeSessions)) {
      target.staffSecurity.activeSessions.forEach((s) => {
        if (!s.revokedAt) s.revokedAt = new Date();
      });
    }
    await target.save();
    socketService.disconnectUserSockets(target._id);

    await AuditLog.create({
      action: status === 'suspended' ? 'STAFF_SUSPENDED' : 'STAFF_UPDATED',
      admin: req.user._id,
      actorRole: req.user.role,
      targetUser: target._id,
      reason: reason.trim(),
      previousState: { accountStatus: previousStatus },
      newState: { accountStatus: status },
    });

    return res.status(200).json({
      success: true,
      message: `Staff account ${status === 'suspended' ? 'suspended' : 'reactivated'}.`,
      data: { user: target.toJSON() },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/staff/:id/revoke-sessions
 */
exports.revokeStaffSessions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    target.tokenVersion = (target.tokenVersion || 0) + 1;
    if (target.staffSecurity && Array.isArray(target.staffSecurity.activeSessions)) {
      target.staffSecurity.activeSessions.forEach((s) => {
        if (!s.revokedAt) s.revokedAt = new Date();
      });
    }
    await target.save();
    socketService.disconnectUserSockets(target._id);

    await AuditLog.create({
      action: 'SESSION_REVOKED',
      admin: req.user._id,
      actorRole: req.user.role,
      targetUser: target._id,
      reason: 'All active sessions revoked by Super Admin',
    });

    return res.status(200).json({
      success: true,
      message: 'All active sessions revoked for user.',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/roles
 */
exports.getRolesAndPermissions = async (req, res, next) => {
  try {
    const customRoles = await Role.find({}).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: {
        allPermissions: ALL_PERMISSIONS,
        systemTemplates: Object.entries(ROLE_TEMPLATES).map(([key, val]) => ({
          key,
          label: val.label,
          description: val.description,
          permissions: val.permissions,
          isSystem: true,
        })),
        customRoles,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/roles
 */
exports.createCustomRole = async (req, res, next) => {
  try {
    const { name, description, permissions } = req.body;
    if (!name || !Array.isArray(permissions)) {
      return res.status(400).json({
        success: false,
        message: 'Role name and permissions array are required.',
      });
    }
    const invalid = permissions.filter((p) => !VALID_PERMISSION_SET.has(p));
    if (invalid.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Unknown permissions are not allowed: ${invalid.join(', ')}`,
      });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const role = await Role.create({
      name: name.trim(),
      slug,
      description: (description || '').trim(),
      permissions: Array.from(new Set(permissions)),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await AuditLog.create({
      action: 'ROLE_CREATED',
      admin: req.user._id,
      actorRole: req.user.role,
      reason: `Created custom role ${role.name}`,
      newState: { roleId: role._id, permissions: role.permissions },
    });

    return res.status(201).json({ success: true, data: { role } });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/admin/roles/:id
 */
exports.updateCustomRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, permissions } = req.body;
    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ success: false, message: 'Custom role not found.' });
    }

    if (Array.isArray(permissions)) {
      const invalid = permissions.filter((p) => !VALID_PERMISSION_SET.has(p));
      if (invalid.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Unknown permissions are not allowed: ${invalid.join(', ')}`,
        });
      }
      role.permissions = Array.from(new Set(permissions));
    }
    if (name && name.trim()) role.name = name.trim();
    if (typeof description === 'string') role.description = description.trim();
    role.updatedBy = req.user._id;
    await role.save();

    await AuditLog.create({
      action: 'ROLE_UPDATED',
      admin: req.user._id,
      actorRole: req.user.role,
      reason: `Updated custom role ${role.name}`,
      newState: { roleId: role._id, permissions: role.permissions },
    });

    return res.status(200).json({ success: true, data: { role } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/vehicles
 */
exports.getAdminVehicles = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const status = req.query.status;
    const search = (req.query.search || '').trim();

    const query = {};
    if (status && status !== 'all') {
      if (status === 'verified') query.status = 'active';
      else if (status === 'pending') query.status = 'pending_verification';
      else if (status === 'rejected') query.status = 'rejected';
    }
    if (search) {
      query.$or = [
        { make: { $regex: search, $options: 'i' } },
        { model: { $regex: search, $options: 'i' } },
        { registrationNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const [vehicles, total] = await Promise.all([
      Vehicle.find(query)
        .populate('owner', 'name email phone driverProfile.onboardingStatus')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Vehicle.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        vehicles,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/admin/vehicles/:id/verify
 */
exports.verifyAdminVehicle = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be "approve" or "reject".',
      });
    }
    if (action === 'reject' && (!reason || !reason.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A reason is mandatory when rejecting a vehicle.',
      });
    }

    const vehicle = await Vehicle.findById(id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    const previousStatus = vehicle.status;
    vehicle.status = action === 'approve' ? 'active' : 'rejected';
    await vehicle.save();

    await AuditLog.create({
      action: action === 'approve' ? 'VEHICLE_VERIFIED' : 'VEHICLE_REJECTED',
      admin: req.user._id,
      actorRole: req.user.role,
      targetUser: vehicle.owner,
      reason: (reason || `Vehicle ${action}d by admin`).trim(),
      previousState: { status: previousStatus },
      newState: { status: vehicle.status },
      metadata: { vehicleId: vehicle._id, registrationNumber: vehicle.registrationNumber },
    });

    return res.status(200).json({
      success: true,
      message: `Vehicle ${action === 'approve' ? 'approved' : 'rejected'}.`,
      data: { vehicle },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/announcements
 */
exports.getAnnouncements = async (req, res, next) => {
  try {
    const announcements = await Announcement.find({})
      .populate('createdBy', 'name email')
      .populate('publishedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.status(200).json({ success: true, data: { announcements } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/announcements
 */
exports.createAnnouncement = async (req, res, next) => {
  try {
    const { title, body, targetAudience, targetRideId } = req.body;
    if (!title || !body) {
      return res.status(400).json({
        success: false,
        message: 'Announcement title and body are required.',
      });
    }
    const announcement = await Announcement.create({
      title: title.trim(),
      body: body.trim(),
      targetAudience: targetAudience || 'all',
      targetRideId: targetRideId || null,
      status: 'draft',
      createdBy: req.user._id,
    });
    return res.status(201).json({ success: true, data: { announcement } });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/admin/announcements/:id/publish
 */
exports.publishAnnouncement = async (req, res, next) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ success: false, message: 'Announcement not found.' });
    }

    let userQuery = { role: 'user', accountStatus: 'active' };
    if (announcement.targetAudience === 'drivers') {
      userQuery['capabilities.canDrive'] = true;
    } else if (announcement.targetAudience === 'passengers') {
      userQuery['capabilities.canRide'] = true;
    }

    const recipients = await User.find(userQuery).select('_id');
    const recipientIds = recipients.map((u) => u._id);

    let inAppCreatedCount = 0;
    let pushSentCount = 0;
    let pushFailedCount = 0;

    if (recipientIds.length > 0) {
      const notifications = recipientIds.map((uid) => ({
        user: uid,
        title: announcement.title,
        message: announcement.body,
        type: 'system_alert',
      }));
      const inserted = await Notification.insertMany(notifications);
      inAppCreatedCount = inserted.length;

      for (const uid of recipientIds.slice(0, 100)) {
        const pushRes = await fcmService.sendPushToUser({
          userId: uid,
          title: announcement.title,
          body: announcement.body,
          data: { type: 'announcement', announcementId: announcement._id.toString() },
        });
        if (!pushRes.skipped) {
          pushSentCount += pushRes.sent || 0;
          pushFailedCount += pushRes.failed || 0;
        }
      }
    }

    announcement.status = 'published';
    announcement.publishedBy = req.user._id;
    announcement.publishedAt = new Date();
    announcement.deliveryStats = {
      intendedCount: recipientIds.length,
      inAppCreatedCount,
      pushSentCount,
      pushFailedCount,
    };
    await announcement.save();

    await AuditLog.create({
      action: 'ANNOUNCEMENT_PUBLISHED',
      admin: req.user._id,
      actorRole: req.user.role,
      reason: `Published announcement "${announcement.title}" to ${announcement.targetAudience}`,
      metadata: { announcementId: announcement._id, deliveryStats: announcement.deliveryStats },
    });

    return res.status(200).json({ success: true, data: { announcement } });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/service-areas & PUT /api/v1/admin/service-areas
 */
exports.getServiceAreas = async (req, res, next) => {
  try {
    const config = await PlatformConfig.getGlobal();
    return res.status(200).json({
      success: true,
      data: { defaultCity: config.defaultCity, serviceAreas: config.serviceAreas },
    });
  } catch (err) {
    next(err);
  }
};

exports.updateServiceAreas = async (req, res, next) => {
  try {
    const { defaultCity, serviceAreas, reason } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'A reason is required to update service areas.',
      });
    }
    const config = await PlatformConfig.getGlobal();
    const prev = { defaultCity: config.defaultCity, serviceAreas: config.serviceAreas };

    if (typeof defaultCity === 'string' && defaultCity.trim()) {
      config.defaultCity = defaultCity.trim();
    }
    if (Array.isArray(serviceAreas)) {
      config.serviceAreas = serviceAreas;
    }
    config.version += 1;
    config.history.push({
      version: config.version,
      changedBy: req.user._id,
      reason: reason.trim(),
      previousValues: prev,
      updatedValues: { defaultCity: config.defaultCity, serviceAreas: config.serviceAreas },
    });
    await config.save();

    await AuditLog.create({
      action: 'CONFIG_UPDATED',
      admin: req.user._id,
      actorRole: req.user.role,
      reason: reason.trim(),
      metadata: { section: 'serviceAreas', version: config.version },
    });

    return res.status(200).json({
      success: true,
      data: { defaultCity: config.defaultCity, serviceAreas: config.serviceAreas, version: config.version },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/admin/search?q=...
 * Permission-aware global search across permitted modules only.
 */
exports.globalAdminSearch = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.status(200).json({ success: true, data: { users: [], rides: [], tickets: [] } });
    }

    const regex = { $regex: q, $options: 'i' };
    const results = { users: [], rides: [], tickets: [] };

    if (hasPermission(req.user, PERMISSIONS.USERS_READ)) {
      results.users = await User.find({
        role: 'user',
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      })
        .select('name role accountStatus driverProfile.onboardingStatus')
        .limit(5);
    }

    if (hasPermission(req.user, PERMISSIONS.RIDES_READ)) {
      results.rides = await Ride.find({
        $or: [{ 'origin.address': regex }, { 'destination.address': regex }],
      })
        .select('origin.address destination.address status departureTime')
        .limit(5);
    }

    if (hasPermission(req.user, PERMISSIONS.TICKETS_READ)) {
      results.tickets = await Ticket.find({
        $or: [{ ticketNumber: regex }, { subject: regex }],
      })
        .select('ticketNumber subject status priority')
        .limit(5);
    }

    return res.status(200).json({ success: true, data: results });
  } catch (err) {
    next(err);
  }
};
