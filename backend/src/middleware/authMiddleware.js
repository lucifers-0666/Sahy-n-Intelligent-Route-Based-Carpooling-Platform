const jwt = require('jsonwebtoken');
const User = require('../models/User');
require('../models/Role');
const { getJwtSecret } = require('../config/jwt');
const { verifyFirebaseIdToken } = require('../config/firebase');
const {
  ADMIN_ROLES,
  hasPermission,
  isAdminRole,
  resolveEffectivePermissions,
} = require('../config/permissions');

/**
 * Extracts bearer token from Authorization header or HttpOnly admin cookie.
 */
const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1].trim();
  }
  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';');
    for (const part of cookies) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'sahyan_admin_session') {
        return decodeURIComponent(rest.join('='));
      }
    }
  }
  return null;
};

/**
 * Authenticates requests via Firebase ID Token first, with seamless fallback
 * to custom JWT. Enforces suspension, tokenVersion revocation, and session revocation.
 */
const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Access token missing.',
      });
    }

    let user = null;
    let firebaseDecoded = null;

    // 1. Attempt Firebase ID Token verification
    try {
      firebaseDecoded = await verifyFirebaseIdToken(token);
      if (firebaseDecoded && firebaseDecoded.uid) {
        user = await User.findOne({ firebaseUid: firebaseDecoded.uid }).populate('customRole');

        // Safe auto-link ONLY for non-privileged public users with verified matching email.
        // Privileged admin accounts must never be auto-linked via unverified email matching.
        if (!user && firebaseDecoded.email && firebaseDecoded.email_verified) {
          const matchingUser = await User.findOne({
            email: firebaseDecoded.email.toLowerCase().trim(),
          }).populate('customRole');

          if (matchingUser && !matchingUser.firebaseUid && !isAdminRole(matchingUser.role)) {
            matchingUser.firebaseUid = firebaseDecoded.uid;
            matchingUser.firebaseProviders.push({
              providerId: firebaseDecoded.firebase?.sign_in_provider || 'google.com',
              uid: firebaseDecoded.uid,
              linkedAt: new Date(),
            });
            await matchingUser.save();
            user = matchingUser;
          }
        }
      }
    } catch (fbErr) {
      if (fbErr.code === 'auth/id-token-expired' || token.startsWith('mock_firebase_expired')) {
        return res.status(401).json({
          success: false,
          message: 'Firebase ID token has expired. Please refresh your session.',
        });
      }
    }

    // 2. Fallback to custom JWT if not verified via Firebase
    if (!user && !firebaseDecoded) {
      try {
        const secret = getJwtSecret();
        const decoded = jwt.verify(token, secret);
        if (decoded && decoded.id) {
          const candidateUser = await User.findById(decoded.id).populate('customRole');
          if (candidateUser) {
            if (decoded.tv !== undefined && decoded.tv !== (candidateUser.tokenVersion || 0)) {
              return res.status(401).json({
                success: false,
                message: 'Session has been revoked. Please log in again.',
              });
            }
            if (decoded.sid && candidateUser.staffSecurity && Array.isArray(candidateUser.staffSecurity.activeSessions)) {
              const sess = candidateUser.staffSecurity.activeSessions.find((s) => s.sessionId === decoded.sid);
              if (!sess || sess.revokedAt) {
                return res.status(401).json({
                  success: false,
                  message: 'Administrative session has been revoked. Please log in again.',
                });
              }
            }
            req.sessionId = decoded.sid || null;
            user = candidateUser;
          }
        }
      } catch (jwtErr) {
        // Both verification attempts failed
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: firebaseDecoded
          ? 'User profile not found. Please complete profile bootstrap.'
          : 'Invalid or expired token.',
      });
    }

    // Universal suspension check (no exemptions for admin roles)
    if (user.accountStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        errorCode: 'ACCOUNT_SUSPENDED',
        message: 'Account has been suspended by administration.',
        suspensionReason: user.suspensionReason || 'Account suspended by administration.',
        suspendedAt: user.suspendedAt,
      });
    }

    req.user = user;
    req.effectivePermissions = resolveEffectivePermissions(user);
    if (firebaseDecoded) {
      req.firebaseUser = firebaseDecoded;
    }
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.',
    });
  }
};

const verifyFirebaseTokenOnly = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Firebase ID token missing.',
      });
    }

    const decoded = await verifyFirebaseIdToken(token);
    req.firebaseUser = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.code === 'auth/id-token-expired'
        ? 'Firebase ID token has expired.'
        : 'Invalid Firebase ID token.',
    });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    let user = null;
    try {
      const fbDecoded = await verifyFirebaseIdToken(token);
      if (fbDecoded && fbDecoded.uid) {
        user = await User.findOne({ firebaseUid: fbDecoded.uid }).populate('customRole');
      }
    } catch (_) {}

    if (!user) {
      try {
        const secret = getJwtSecret();
        const decoded = jwt.verify(token, secret);
        user = await User.findById(decoded.id).populate('customRole');
      } catch (_) {}
    }

    req.user = user || null;
    next();
  } catch (error) {
    req.user = null;
    next();
  }
};

const adminAuth = (req, res, next) => {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrative privileges required.',
    });
  }
  if (req.user.accountStatus === 'suspended') {
    return res.status(403).json({
      success: false,
      errorCode: 'ACCOUNT_SUSPENDED',
      message: 'Administrative account is suspended.',
    });
  }
  next();
};

/**
 * Granular permission enforcement middleware (authoritative).
 */
const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }
    if (!hasPermission(req.user, permission)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Missing required permission: ${permission}`,
      });
    }
    return next();
  };
};

/**
 * Strict role enforcement without legacy 'admin' bypass.
 */
const requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    const userRole = req.user.role;
    if (userRole === 'super_admin' || allowedRoles.includes(userRole)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Access denied. Operation requires role: ${allowedRoles.join(', ')}.`,
    });
  };
};

module.exports = {
  authenticate,
  protect: authenticate,
  verifyFirebaseTokenOnly,
  optionalAuth,
  adminAuth,
  requirePermission,
  requireRole,
  ADMIN_ROLES,
};
