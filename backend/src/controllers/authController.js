const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
require('../models/Role');
const AuditLog = require('../models/AuditLog');
const otpService = require('../services/otpService');
const passwordService = require('../services/passwordService');
const emailService = require('../services/emailService');
const socketService = require('../services/socketService');
const { initFirebase } = require('../config/firebase');
const { getJwtSecret, getJwtExpiresIn } = require('../config/jwt');
const { resolveEffectivePermissions, isAdminRole } = require('../config/permissions');

const generateAccessToken = (userId, tokenVersion = 0, sessionId = null) => {
  const secret = getJwtSecret();
  const payload = { id: userId, tv: tokenVersion };
  if (sessionId) payload.sid = sessionId;
  return jwt.sign(payload, secret, {
    expiresIn: getJwtExpiresIn(),
  });
};

/**
 * Validates password policy:
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
const validatePasswordPolicy = (password) => {
  if (!password || typeof password !== 'string') {
    return 'Password is required';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!/\d/.test(password)) {
    return 'Password must contain at least one number';
  }
  if (!/[\W_]/.test(password)) {
    return 'Password must contain at least one special character';
  }
  return null;
};

/**
 * POST /api/v1/auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;

    // Full name validation
    if (!name || name.trim().length < 2 || name.trim().length > 50) {
      return res.status(400).json({ success: false, message: 'Name must be between 2 and 50 characters' });
    }

    // Email validation
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!email || !emailRegex.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    // Indian mobile phone validation
    const cleanPhone = phone ? phone.toString().replace(/\D/g, '') : '';
    const phoneRegex = /^[6-9]\d{9}$/;
    const localPhone = cleanPhone.length === 12 && cleanPhone.startsWith('91')
        ? cleanPhone.substring(2)
        : cleanPhone;

    if (!phoneRegex.test(localPhone)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid 10-digit Indian mobile number' });
    }

    // Password policy validation
    const passwordError = validatePasswordPolicy(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    // Check duplicate email
    const normalizedEmail = email.toLowerCase().trim();
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists' });
    }

    // Check duplicate phone
    const formattedPhone = `+91${localPhone}`;
    const existingPhone = await User.findOne({ phone: formattedPhone });
    if (existingPhone) {
      return res.status(400).json({ success: false, message: 'An account with this mobile number already exists' });
    }

    // Generate initial 6-digit cryptographic OTP
    const otpCode = otpService.generateOtpCode(6);
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: formattedPhone,
      password,
      isVerified: false,
      otpInfo: {
        code: otpCode,
        expiresAt: otpExpires,
        attempts: 1,
        verificationAttempts: 0,
        lastRequestedAt: new Date(),
      },
    });

    const otpResult = await otpService.sendOtp(formattedPhone, otpCode);
    if (!otpResult.success) {
      return res.status(503).json({
        success: false,
        message: 'Account created, but SMS verification delivery is currently unavailable. Please retry sending OTP.',
      });
    }

    return res.status(201).json({
      success: true,
      message: otpResult.devMode
        ? 'Registration successful. Verification code generated in development mode.'
        : 'Registration successful. OTP sent for verification.',
      data: {
        user: user.toJSON(),
        otpDispatch: {
          accepted: otpResult.accepted,
          provider: otpResult.provider,
          devMode: otpResult.devMode,
        },
      },
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { emailOrPhone, identifier, email, phone, password } = req.body;
    const targetIdentifier = identifier || emailOrPhone || email || phone;

    if (!targetIdentifier || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email/phone and password' });
    }

    const cleanInput = targetIdentifier.trim();
    let query = { email: cleanInput.toLowerCase() };

    if (!cleanInput.includes('@')) {
      const cleanPhone = cleanInput.replace(/\D/g, '');
      const localPhone = cleanPhone.length === 12 && cleanPhone.startsWith('91')
          ? cleanPhone.substring(2)
          : cleanPhone;
      const formattedPhone = localPhone.length === 10 ? `+91${localPhone}` : cleanInput;
      query = { phone: formattedPhone };
    }

    const user = await User.findOne(query).select('+password').populate('customRole');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const adminAccount = isAdminRole(user.role);
    if (adminAccount && user.staffSecurity?.lockedUntil && user.staffSecurity.lockedUntil > new Date()) {
      return res.status(429).json({
        success: false,
        message: 'Too many failed login attempts. Account temporarily locked for 15 minutes.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      if (adminAccount) {
        if (!user.staffSecurity) user.staffSecurity = {};
        user.staffSecurity.failedLoginAttempts = (user.staffSecurity.failedLoginAttempts || 0) + 1;
        if (user.staffSecurity.failedLoginAttempts >= 5) {
          user.staffSecurity.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        }
        await user.save();
      }
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        errorCode: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended by the Sahyān administration team.',
        suspensionReason: user.suspensionReason || 'Account suspended by administration.',
        suspendedAt: user.suspendedAt,
      });
    }

    // Block unverified accounts from logging in via password
    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your mobile number before logging in',
        isVerified: false,
        phone: user.phone,
      });
    }

    let sessionId = null;
    if (adminAccount) {
      sessionId = crypto.randomUUID();
      if (!user.staffSecurity) user.staffSecurity = {};
      user.staffSecurity.failedLoginAttempts = 0;
      user.staffSecurity.lockedUntil = null;
      user.staffSecurity.lastLoginIp = req.ip || '';
      if (!Array.isArray(user.staffSecurity.activeSessions)) {
        user.staffSecurity.activeSessions = [];
      }
      user.staffSecurity.activeSessions.push({
        sessionId,
        userAgent: (req.headers['user-agent'] || '').slice(0, 200),
        ip: req.ip || '',
        createdAt: new Date(),
        lastActiveAt: new Date(),
      });
      if (user.staffSecurity.activeSessions.length > 10) {
        user.staffSecurity.activeSessions = user.staffSecurity.activeSessions.slice(-10);
      }
      user.lastLoginAt = new Date();
      await user.save();

      await AuditLog.create({
        action: 'ADMIN_LOGIN',
        admin: user._id,
        actorRole: user.role,
        reason: 'Administrative sign-in',
        metadata: { sessionId, ip: req.ip || '' },
      });
    }

    const token = generateAccessToken(user._id, user.tokenVersion || 0, sessionId);
    const effectivePermissions = adminAccount ? resolveEffectivePermissions(user) : undefined;

    if (adminAccount) {
      res.cookie('sahyan_admin_session', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      accessToken: token,
      token,
      effectivePermissions,
      data: {
        token,
        accessToken: token,
        user: user.toJSON(),
        effectivePermissions,
      },
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me or /api/v1/auth/me
 */
const getMe = async (req, res, next) => {
  try {
    const user = req.user.toJSON ? req.user.toJSON() : req.user;
    return res.status(200).json({
      success: true,
      message: 'Authenticated user profile retrieved successfully',
      data: {
        user,
      },
      user,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/send-otp
 */
const sendOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }

    const cleanPhone = phone.toString().replace(/\D/g, '');
    const localPhone = cleanPhone.length === 12 && cleanPhone.startsWith('91')
        ? cleanPhone.substring(2)
        : cleanPhone;

    if (localPhone.length !== 10) {
      return res.status(400).json({ success: false, message: 'Please provide a valid 10-digit mobile number' });
    }

    const formattedPhone = `+91${localPhone}`;
    let user = await User.findOne({ phone: formattedPhone });
    if (!user) {
      // Auto-provision user account for passwordless phone login/signup
      user = await User.create({
        name: `Traveler ${localPhone.slice(-4)}`,
        phone: formattedPhone,
        isVerified: false,
        authProvider: 'local',
      });
    }

    if (otpService.isRateLimited(user.otpInfo)) {
      return res.status(429).json({ success: false, message: 'Too many OTP requests. Please wait before requesting a new code.' });
    }

    const now = new Date();
    let currentAttempts = 1;
    if (user.otpInfo && user.otpInfo.lastRequestedAt) {
      const diffMins = (now - new Date(user.otpInfo.lastRequestedAt)) / (1000 * 60);
      if (diffMins < 10) {
        currentAttempts = (user.otpInfo.attempts || 0) + 1;
      }
    }

    const otpCode = otpService.generateOtpCode(6);
    user.otpInfo = {
      code: otpCode,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      attempts: currentAttempts,
      verificationAttempts: 0,
      lastRequestedAt: now,
    };

    await user.save();
    const otpResult = await otpService.sendOtp(formattedPhone, otpCode);

    if (!otpResult.success) {
      return res.status(503).json({
        success: false,
        message: otpResult.message || 'SMS provider unavailable. Please try again shortly.',
        retryable: otpResult.retryable,
      });
    }

    return res.status(200).json({
      success: true,
      message: otpResult.devMode
        ? 'Verification code generated in development mode'
        : 'OTP sent successfully',
      data: {
        accepted: otpResult.accepted,
        provider: otpResult.provider,
        devMode: otpResult.devMode,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/verify-otp
 */
const verifyOtp = async (req, res, next) => {
  try {
    const { phone, otp } = req.body;
    if (!otp) {
      return res.status(400).json({ success: false, message: 'OTP is required' });
    }

    let user;
    if (req.user) {
      user = req.user;
    } else if (phone) {
      const cleanPhone = phone.toString().replace(/\D/g, '');
      const localPhone = cleanPhone.length === 12 && cleanPhone.startsWith('91')
          ? cleanPhone.substring(2)
          : cleanPhone;
      const formattedPhone = localPhone.length === 10 ? `+91${localPhone}` : phone;
      user = await User.findOne({ phone: formattedPhone });
    }

    if (!user) {
      return res.status(400).json({ success: false, message: 'User account not found' });
    }

    if (!user.otpInfo || !user.otpInfo.code) {
      return res.status(400).json({ success: false, message: 'No active OTP request found. Please request a new OTP.' });
    }

    if (new Date() > new Date(user.otpInfo.expiresAt)) {
      user.otpInfo = undefined;
      await user.save();
      return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new OTP.' });
    }

    // Check verification attempts limit (max 5 failed attempts)
    user.otpInfo.verificationAttempts = (user.otpInfo.verificationAttempts || 0) + 1;
    if (user.otpInfo.verificationAttempts > 5) {
      user.otpInfo = undefined;
      await user.save();
      return res.status(400).json({ success: false, message: 'Too many failed verification attempts. Please request a new OTP.' });
    }

    const trimmedOtp = otp.toString().trim();
    // Validate exclusively against the server-generated cryptographic OTP (no bypasses)
    if (user.otpInfo.code !== trimmedOtp) {
      await user.save();
      return res.status(400).json({ success: false, message: 'Invalid OTP code' });
    }

    // Mark user verified and clear OTP
    user.isVerified = true;
    user.otpInfo = undefined;
    await user.save();

    const token = generateAccessToken(user._id, user.tokenVersion || 0);

    return res.status(200).json({
      success: true,
      message: 'Mobile number verified successfully',
      accessToken: token,
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/forgot-password
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Valid email address is required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      // Do not reveal user existence for security
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, password reset instructions have been sent.',
      });
    }

    // Firebase-only accounts without a local password must reset via Firebase Auth
    if (user.authProvider && user.authProvider !== 'local' && !user.password) {
      await AuditLog.create({
        action: 'PASSWORD_RESET_SKIPPED_FIREBASE_MANAGED',
        actorRole: 'system',
        targetUser: user._id,
        reason: `Password reset skipped for Firebase-managed account (${user.authProvider})`,
      });
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, password reset instructions have been sent.',
      });
    }

    const { rawToken, hashedToken, expiresAt } = passwordService.generateResetToken();
    user.resetPasswordInfo = { token: hashedToken, expiresAt };
    await user.save();

    const emailResult = await emailService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      rawToken,
      expiresAt,
    });

    await AuditLog.create({
      action: emailResult.accepted ? 'PASSWORD_RESET_EMAIL_DISPATCHED' : 'PASSWORD_RESET_EMAIL_FAILED',
      actorRole: 'system',
      targetUser: user._id,
      reason: emailResult.accepted
        ? `Password reset email handled via ${emailResult.provider}`
        : `Password reset email failed via ${emailResult.provider}: ${emailResult.error || 'unknown'}`,
      metadata: {
        provider: emailResult.provider,
        delivered: emailResult.delivered,
        devMode: emailResult.devMode,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'If an account exists with this email, password reset instructions have been sent.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/reset-password
 */
const resetPassword = async (req, res, next) => {
  try {
    const token = req.body.token;
    const newPassword = req.body.newPassword || req.body.password;
    if (!token || typeof token !== 'string' || !newPassword) {
      return res.status(400).json({ success: false, message: 'Valid token and new password are required' });
    }

    const passwordError = validatePasswordPolicy(newPassword);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const hashedToken = passwordService.hashToken(token.trim());
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Single atomic operation: verify token + expiry, update password hash, consume token, and revoke prior JWTs
    const user = await User.findOneAndUpdate(
      {
        'resetPasswordInfo.token': hashedToken,
        'resetPasswordInfo.expiresAt': { $gt: new Date() },
      },
      {
        $set: { password: hashedPassword },
        $unset: { resetPasswordInfo: 1 },
        $inc: { tokenVersion: 1 },
      },
      { new: true }
    );

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token' });
    }

    await AuditLog.create({
      action: 'PASSWORD_RESET_COMPLETED',
      actorRole: 'user',
      targetUser: user._id,
      reason: 'Password reset completed and active custom sessions revoked',
    });

    return res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};


/**
 * POST /api/v1/auth/firebase-sync
 * Idempotently provisions or updates a MongoDB user record from a verified Firebase ID token.
 */
const firebaseSync = async (req, res, next) => {
  try {
    const firebaseUser = req.firebaseUser;
    if (!firebaseUser || !firebaseUser.uid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Firebase authentication session.',
      });
    }

    const {
      uid,
      email,
      email_verified: emailVerified,
      phone_number: phoneNumber,
      name: fbName,
      picture,
      firebase: fbMeta,
    } = firebaseUser;

    const provider = fbMeta?.sign_in_provider || 'custom';

    // 1. Check if user already exists by firebaseUid
    let user = await User.findOne({ firebaseUid: uid });
    if (user) {
      let modified = false;
      if (req.body.name && req.body.name.trim().length >= 2 && user.name === 'Sahyān Traveler') {
        user.name = req.body.name.trim();
        modified = true;
      }
      if (phoneNumber && !user.phone) {
        user.phone = phoneNumber;
        user.isVerified = true;
        modified = true;
      }
      if (email && emailVerified && !user.email) {
        user.email = email.toLowerCase().trim();
        modified = true;
      }
      if (picture && !user.profileImage) {
        user.profileImage = picture;
        modified = true;
      }
      user.lastLoginAt = new Date();
      await user.save();

      if (user.accountStatus === 'suspended') {
        return res.status(403).json({
          success: false,
          errorCode: 'ACCOUNT_SUSPENDED',
          message: 'Your account has been suspended by the Sahyān administration team.',
          suspensionReason: user.suspensionReason || 'Account suspended by administration.',
          suspendedAt: user.suspendedAt,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Profile synchronized successfully.',
        isNewUser: false,
        user: user.toJSON(),
      });
    }

    // 2. Safe account association by verified email (never auto-link privileged admin accounts)
    if (email && emailVerified) {
      const existingByEmail = await User.findOne({ email: email.toLowerCase().trim() });
      if (existingByEmail && !isAdminRole(existingByEmail.role)) {
        existingByEmail.firebaseUid = uid;
        const alreadyLinked = existingByEmail.firebaseProviders.some((p) => p.providerId === provider);
        if (!alreadyLinked) {
          existingByEmail.firebaseProviders.push({ providerId: provider, uid, linkedAt: new Date() });
        }
        await existingByEmail.save();
        return res.status(200).json({
          success: true,
          message: 'Existing account linked with Firebase credentials.',
          isNewUser: false,
          user: existingByEmail.toJSON(),
        });
      }
    }

    // 3. Safe account association by verified phone number
    if (phoneNumber) {
      const cleanPhone = phoneNumber.replace(/\D/g, '').slice(-10);
      const formattedPhone = `+91${cleanPhone}`;
      const existingByPhone = await User.findOne({ phone: formattedPhone });
      if (existingByPhone && !existingByPhone.firebaseUid) {
        existingByPhone.firebaseUid = uid;
        existingByPhone.isVerified = true;
        existingByPhone.firebaseProviders.push({ providerId: 'phone', uid, linkedAt: new Date() });
        await existingByPhone.save();
        return res.status(200).json({
          success: true,
          message: 'Existing mobile account linked with Firebase credentials.',
          isNewUser: false,
          user: existingByPhone.toJSON(),
        });
      }
    }

    // 4. Create new user profile in MongoDB
    const clientName = req.body.name && req.body.name.trim().length >= 2
      ? req.body.name.trim()
      : (fbName || 'Sahyān Traveler');

    const cleanPhone = phoneNumber
      ? `+91${phoneNumber.replace(/\D/g, '').slice(-10)}`
      : (req.body.phone ? `+91${req.body.phone.toString().replace(/\D/g, '').slice(-10)}` : undefined);

    let authProviderType = 'local';
    if (provider.includes('phone')) authProviderType = 'firebase_phone';
    else if (provider.includes('google')) authProviderType = 'firebase_google';
    else if (provider.includes('password')) authProviderType = 'firebase_email';
    else authProviderType = 'firebase_mixed';

    try {
      user = await User.create({
        firebaseUid: uid,
        name: clientName,
        email: email ? email.toLowerCase().trim() : undefined,
        phone: cleanPhone,
        profileImage: picture || req.body.profileImage || '',
        city: req.body.city || 'Ahmedabad',
        isVerified: !!phoneNumber,
        authProvider: authProviderType,
        lastLoginAt: new Date(),
        firebaseProviders: [
          {
            providerId: provider,
            uid,
            linkedAt: new Date(),
          },
        ],
      });
    } catch (createErr) {
      // Handle concurrent firebase-sync calls safely by reloading existing user on E11000
      if (createErr && createErr.code === 11000) {
        user = await User.findOne({ firebaseUid: uid });
        if (user) {
          return res.status(200).json({
            success: true,
            message: 'Account synchronized successfully.',
            isNewUser: false,
            user: user.toJSON(),
          });
        }
      }
      throw createErr;
    }

    return res.status(201).json({
      success: true,
      message: 'Account provisioned successfully.',
      isNewUser: true,
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/link-provider
 */
const linkProvider = async (req, res, next) => {
  try {
    const { providerId, providerUid } = req.body;
    if (!providerId || !providerUid) {
      return res.status(400).json({
        success: false,
        message: 'Provider details are required for account linking.',
      });
    }

    const user = req.user;
    const alreadyLinked = user.firebaseProviders.some(
      (p) => p.providerId === providerId || p.uid === providerUid
    );

    if (alreadyLinked) {
      return res.status(200).json({
        success: true,
        message: 'Provider already linked to this profile.',
        user: user.toJSON(),
      });
    }

    user.firebaseProviders.push({
      providerId,
      uid: providerUid,
      linkedAt: new Date(),
    });
    user.authProvider = 'firebase_mixed';
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Provider linked successfully.',
      user: user.toJSON(),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/logout
 * Device logout & optional global session revocation endpoint
 */
const logout = async (req, res, next) => {
  try {
    const { fcmToken, deviceId, allDevices = false } = req.body || {};

    if (req.user) {
      const updateOps = {};

      if (allDevices === true) {
        updateOps.$inc = { tokenVersion: 1 };
        updateOps.$set = { deviceTokens: [] };
        if (req.user.firebaseUid) {
          try {
            const { getApps, getAuth } = initFirebase();
            if (getApps().length > 0) {
              await getAuth().revokeRefreshTokens(req.user.firebaseUid);
            }
          } catch (fbErr) {
            console.warn('[Logout] Firebase refresh-token revocation skipped:', fbErr.message);
          }
        }
      } else if (fcmToken || deviceId) {
        const pullCriteria = fcmToken ? { token: fcmToken } : { deviceId };
        updateOps.$pull = { deviceTokens: pullCriteria };
      }

      if (Object.keys(updateOps).length > 0) {
        await User.updateOne({ _id: req.user._id }, updateOps);
      }

      if (req.sessionId && req.user.staffSecurity?.activeSessions) {
        await User.updateOne(
          { _id: req.user._id, 'staffSecurity.activeSessions.sessionId': req.sessionId },
          { $set: { 'staffSecurity.activeSessions.$.revokedAt': new Date() } }
        );
      }

      socketService.disconnectUserSockets(req.user._id);

      await AuditLog.create({
        action: 'USER_LOGOUT',
        actorRole: req.user.role || 'user',
        targetUser: req.user._id,
        reason: allDevices === true ? 'Global logout across all devices' : 'Single-device logout',
      });
    }

    res.clearCookie('sahyan_admin_session');

    return res.status(200).json({
      success: true,
      message: allDevices === true
        ? 'All active sessions revoked successfully.'
        : 'Device session logged out successfully.',
      revokedAllDevices: allDevices === true,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/appeal
 * Submit reinstatement appeal for suspended or restricted accounts
 */
const submitAppeal = async (req, res, next) => {
  try {
    const { reason, email, phone } = req.body;
    if (!reason || String(reason).trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'A detailed appeal reason of at least 5 characters is required.',
      });
    }

    let user = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, getJwtSecret());
        if (decoded && decoded.id) {
          user = await User.findById(decoded.id);
        }
      } catch (_) {
        // Token might be invalid or expired; fallback to email/phone lookup
      }
    }

    if (!user && email) {
      user = await User.findOne({ email: email.toLowerCase().trim() });
    }
    if (!user && phone) {
      user = await User.findOne({ phone: phone.trim() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found. Please provide registered email or phone.',
      });
    }

    if (!user.appeals) user.appeals = [];
    user.appeals.push({
      reason: String(reason).trim(),
      status: 'pending',
      submittedAt: new Date(),
    });
    await user.save();

    await AuditLog.create({
      action: 'APPEAL_SUBMITTED',
      targetUser: user._id,
      reason: String(reason).trim(),
      metadata: {
        email: user.email,
        accountStatus: user.accountStatus,
        appealsCount: user.appeals.length,
      },
    });

    return res.status(200).json({
      success: true,
      message: 'Reinstatement appeal submitted successfully. It has been queued for administrative safety review.',
      data: {
        appealIndex: user.appeals.length - 1,
        status: 'pending',
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  sendOtp,
  verifyOtp,
  forgotPassword,
  resetPassword,
  validatePasswordPolicy,
  firebaseSync,
  linkProvider,
  logout,
  submitAppeal,
};

