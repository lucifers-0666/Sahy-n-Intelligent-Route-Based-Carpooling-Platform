const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true,
    },
    authProvider: {
      type: String,
      enum: ['local', 'firebase_phone', 'firebase_google', 'firebase_email', 'firebase_mixed'],
      default: 'local',
    },
    firebaseProviders: [
      {
        providerId: { type: String },
        uid: { type: String },
        linkedAt: { type: Date, default: Date.now },
      },
    ],
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      validate: {
        validator: function (v) {
          if (!v) return true;
          return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+={}\[\]:;"'<>,.~`|\\])/.test(v);
        },
        message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
      },
      select: false,
    },
    profileImage: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      default: 'Ahmedabad',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: [
        'user',
        'super_admin',
        'operations_admin',
        'verification_admin',
        'safety_officer',
        'support_admin',
        'finance_admin',
        'readonly_auditor',
        'custom',
        'admin',
        'support_lead',
      ],
      default: 'user',
    },
    customRole: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      default: null,
    },
    staffSecurity: {
      mfaEnabled: { type: Boolean, default: false },
      mfaSecret: { type: String, default: '', select: false },
      failedLoginAttempts: { type: Number, default: 0 },
      lockedUntil: { type: Date, default: null },
      lastLoginIp: { type: String, default: '' },
      invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      invitedAt: { type: Date, default: null },
      mustChangePassword: { type: Boolean, default: false },
      activeSessions: [
        {
          sessionId: { type: String, required: true },
          userAgent: { type: String, default: '' },
          ip: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
          lastActiveAt: { type: Date, default: Date.now },
          revokedAt: { type: Date, default: null },
        },
      ],
    },
    capabilities: {
      canRide: { type: Boolean, default: true },
      canDrive: { type: Boolean, default: false },
      canBookCash: { type: Boolean, default: true },
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'restricted'],
      default: 'active',
      index: true,
    },
    suspensionReason: {
      type: String,
      default: '',
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspendedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    suspensionUpdatedAt: {
      type: Date,
      default: null,
    },
    driverProfile: {
      onboardingStatus: {
        type: String,
        enum: ['not_started', 'in_progress', 'submitted', 'approved', 'rejected'],
        default: 'not_started',
      },
      licenseNumber: { type: String, default: '' },
      licenseExpiryDate: { type: Date, default: null },
      licenseDocUrl: { type: String, default: '' },
      rcDocUrl: { type: String, default: '' },
      idDocUrl: { type: String, default: '' },
      rejectionReason: { type: String, default: '' },
      verifiedAt: Date,
    },
    fraudMetrics: {
      unpaidReportsCount: { type: Number, default: 0 },
      disputesInitiatedCount: { type: Number, default: 0 },
      disputesLostCount: { type: Number, default: 0 },
      cancellationsLast30Days: { type: Number, default: 0 },
      noShowsCount: { type: Number, default: 0 },
      riskScore: { type: Number, default: 0 },
      riskTier: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'low' },
      lastEvaluatedAt: { type: Date, default: null },
    },
    appeals: [
      {
        reason: { type: String, required: true },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        submittedAt: { type: Date, default: Date.now },
        reviewedAt: { type: Date, default: null },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        reviewerNotes: { type: String, default: '' },
      },
    ],
    rating: {
      average: { type: Number, default: null },
      count: { type: Number, default: 0 },
    },
    bio: {
      type: String,
      maxlength: [140, 'Bio cannot exceed 140 characters'],
      default: '',
    },
    emergencyContacts: [
      {
        name: {
          type: String,
          required: [true, 'Contact name is required'],
          trim: true,
        },
        phone: {
          type: String,
          required: [true, 'Contact phone is required'],
          trim: true,
        },
        relationship: {
          type: String,
          default: 'Family',
          trim: true,
        },
      },
    ],
    savedPlaces: [{ id: String, label: String, address: String, landmark: String }],
    paymentMethods: [{ id: String, title: String, handle: String, isDefault: Boolean }],
    preferences: {
      rideAlerts: { type: Boolean, default: true },
      marketingEmails: { type: Boolean, default: false },
      locationSharing: { type: Boolean, default: true },
      notifications: { type: Boolean, default: true },
      allowSmoking: { type: Boolean, default: false },
      allowPets: { type: Boolean, default: false },
    },
    otpInfo: {
      code: String,
      expiresAt: Date,
      attempts: { type: Number, default: 0 },
      verificationAttempts: { type: Number, default: 0 },
      lastRequestedAt: Date,
    },
    resetPasswordInfo: {
      token: String,
      expiresAt: Date,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    deviceTokens: [
      {
        token: { type: String, required: true },
        platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
        deviceId: { type: String, default: '' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Hash password before saving if modified
userSchema.pre('save', async function (next) {
  if (!this.password || !this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Instance method to compare candidate password
userSchema.methods.matchPassword = async function (candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

// Transform to remove sensitive fields when converting to JSON
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.otpInfo;
    delete ret.resetPasswordInfo;
    if (ret.staffSecurity) {
      delete ret.staffSecurity.mfaSecret;
    }
    delete ret.__v;
    ret.id = ret._id.toString();
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
