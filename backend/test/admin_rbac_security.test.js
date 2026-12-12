const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const app = require('../src/app');
const User = require('../src/models/User');
const Vehicle = require('../src/models/Vehicle');
const AuditLog = require('../src/models/AuditLog');
const PlatformConfig = require('../src/models/PlatformConfig');
const initSocketService = require('../src/services/socketService');

let mongoServer;
let httpServer;
let baseUrl;

let superAdminToken;
let superAdminId;
let supportToken;
let safetyToken;
let verificationToken;
let publicUserId;
let publicUserToken;

test.before(async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_for_rbac_suite';
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  httpServer = http.createServer(app);
  const io = new Server(httpServer, { cors: { origin: '*' } });
  initSocketService(io);

  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const { port } = httpServer.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const superAdmin = await User.create({
    name: 'Super Admin',
    email: 'super.rbac@sahyan.app',
    phone: '+919900000101',
    password: 'Password@123',
    role: 'super_admin',
    isVerified: true,
    accountStatus: 'active',
  });
  superAdminId = superAdmin._id.toString();

  await User.create({
    name: 'Support Admin',
    email: 'support.rbac@sahyan.app',
    phone: '+919900000102',
    password: 'Password@123',
    role: 'support_admin',
    isVerified: true,
    accountStatus: 'active',
  });

  await User.create({
    name: 'Safety Officer',
    email: 'safety.rbac@sahyan.app',
    phone: '+919900000103',
    password: 'Password@123',
    role: 'safety_officer',
    isVerified: true,
    accountStatus: 'active',
  });

  await User.create({
    name: 'Verification Admin',
    email: 'verify.rbac@sahyan.app',
    phone: '+919900000104',
    password: 'Password@123',
    role: 'verification_admin',
    isVerified: true,
    accountStatus: 'active',
  });

  const pubUser = await User.create({
    name: 'Public Traveler',
    email: 'public.rbac@sahyan.app',
    phone: '+919900000105',
    password: 'Password@123',
    role: 'user',
    isVerified: true,
    accountStatus: 'active',
  });
  publicUserId = pubUser._id.toString();

  const loginAs = async (email) => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password@123' }),
    });
    const body = await res.json();
    return { status: res.status, body, cookie: res.headers.get('set-cookie') };
  };

  const sLogin = await loginAs('super.rbac@sahyan.app');
  assert.strictEqual(sLogin.status, 200);
  assert.ok(sLogin.cookie && sLogin.cookie.includes('sahyan_admin_session='));
  assert.ok(Array.isArray(sLogin.body.effectivePermissions));
  superAdminToken = sLogin.body.token;

  supportToken = (await loginAs('support.rbac@sahyan.app')).body.token;
  safetyToken = (await loginAs('safety.rbac@sahyan.app')).body.token;
  verificationToken = (await loginAs('verify.rbac@sahyan.app')).body.token;
  publicUserToken = (await loginAs('public.rbac@sahyan.app')).body.token;
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
  if (httpServer) httpServer.close();
});

test('1. Zero-data dashboard metrics exclude staff accounts and return null growth/utilization', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/stats`, {
    headers: { Authorization: `Bearer ${superAdminToken}` },
  });
  assert.strictEqual(res.status, 200);
  const { data } = await res.json();
  // Only 1 public user exists (the 4 staff accounts are excluded)
  assert.strictEqual(data.totalUsers, 1);
  assert.strictEqual(data.actualUserGrowth, null);
  assert.strictEqual(data.seatUtilization, null);
  assert.strictEqual(data.totalFuelSplit, 0);
});

test('2. Public user is denied all admin endpoints with 403', async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/users`, {
    headers: { Authorization: `Bearer ${publicUserToken}` },
  });
  assert.strictEqual(res.status, 403);
});

test('3. Direct API access denied for restricted roles despite hidden UI', async () => {
  const auditRes = await fetch(`${baseUrl}/api/v1/admin/audit-logs`, {
    headers: { Authorization: `Bearer ${supportToken}` },
  });
  assert.strictEqual(auditRes.status, 403);

  const staffRes = await fetch(`${baseUrl}/api/v1/admin/staff`, {
    headers: { Authorization: `Bearer ${verificationToken}` },
  });
  assert.strictEqual(staffRes.status, 403);
});

test('4. Custom role creation rejects unknown permissions and enforces assigned permissions', async () => {
  const badRes = await fetch(`${baseUrl}/api/v1/admin/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({ name: 'Bad Role', permissions: ['nonexistent.perm'] }),
  });
  assert.strictEqual(badRes.status, 400);

  const goodRes = await fetch(`${baseUrl}/api/v1/admin/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({
      name: 'Vehicle Inspector',
      description: 'Can only inspect and verify vehicles',
      permissions: ['vehicles.read', 'vehicles.verify'],
    }),
  });
  assert.strictEqual(goodRes.status, 201);
  const { data } = await goodRes.json();
  assert.strictEqual(data.role.permissions.length, 2);
});

test('5. Last Super Admin protection blocks self-demotion and demotion of sole Super Admin', async () => {
  const selfRes = await fetch(`${baseUrl}/api/v1/admin/users/${superAdminId}/role`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({ role: 'operations_admin' }),
  });
  assert.strictEqual(selfRes.status, 403);
});

test('6. Staff invitation and acceptance onboarding flow', async () => {
  const inviteRes = await fetch(`${baseUrl}/api/v1/admin/staff/invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({
      name: 'Finance Lead',
      email: 'finance.invited@sahyan.app',
      role: 'finance_admin',
    }),
  });
  assert.strictEqual(inviteRes.status, 201);
  const { data: inviteData } = await inviteRes.json();
  assert.ok(inviteData.inviteToken);

  const acceptRes = await fetch(`${baseUrl}/api/v1/admin/staff/accept-invite`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: inviteData.inviteToken,
      password: 'Finance@123',
      phone: '+919900000199',
    }),
  });
  assert.strictEqual(acceptRes.status, 201);
  const acceptData = await acceptRes.json();
  assert.strictEqual(acceptData.data.user.role, 'finance_admin');
});

test('7. Suspended admin loses access immediately (no admin exemption)', async () => {
  const legacyAdmin = await User.create({
    name: 'Legacy Admin',
    email: 'legacy.suspended@sahyan.app',
    phone: '+919900000188',
    password: 'Password@123',
    role: 'admin',
    isVerified: true,
    accountStatus: 'suspended',
    suspensionReason: 'Security review',
  });

  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'legacy.suspended@sahyan.app', password: 'Password@123' }),
  });
  assert.strictEqual(loginRes.status, 403);
  await User.deleteOne({ _id: legacyAdmin._id });
});

test('8. Session revocation invalidates existing admin JWT', async () => {
  const invitedUser = await User.findOne({ email: 'finance.invited@sahyan.app' });
  const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'finance.invited@sahyan.app', password: 'Finance@123' }),
  });
  const { token } = await loginRes.json();

  const revokeRes = await fetch(`${baseUrl}/api/v1/admin/staff/${invitedUser._id}/revoke-sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${superAdminToken}` },
  });
  assert.strictEqual(revokeRes.status, 200);

  const meRes = await fetch(`${baseUrl}/api/v1/admin/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.strictEqual(meRes.status, 401);
});

test('9. Socket.IO emergency channel denies support_admin and allows safety_officer', async () => {
  const supportSocket = Client(baseUrl, { auth: { token: supportToken }, transports: ['websocket'] });
  const supportErr = await new Promise((resolve) => {
    supportSocket.on('connect', () => supportSocket.emit('join_admin_channel'));
    supportSocket.on('error', (err) => resolve(err));
  });
  assert.match(supportErr.message, /safety\.read/i);
  supportSocket.disconnect();

  const safetySocket = Client(baseUrl, { auth: { token: safetyToken }, transports: ['websocket'] });
  const joined = await new Promise((resolve) => {
    safetySocket.on('connect', () => safetySocket.emit('join_admin_channel'));
    safetySocket.on('admin_channel_joined', (data) => resolve(data));
  });
  assert.strictEqual(joined.channel, 'admin_emergency_channel');
  safetySocket.disconnect();
});

test('10. PII unmasking blocks non-allowlisted fields like password and audits valid reveals', async () => {
  const badUnmask = await fetch(`${baseUrl}/api/v1/admin/audit/unmask-pii`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({ resourceId: publicUserId, fieldName: 'password', reason: 'Test' }),
  });
  assert.strictEqual(badUnmask.status, 400);

  const okUnmask = await fetch(`${baseUrl}/api/v1/admin/audit/unmask-pii`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({ resourceId: publicUserId, fieldName: 'phone', reason: 'Safety verification' }),
  });
  assert.strictEqual(okUnmask.status, 200);
  const data = await okUnmask.json();
  assert.strictEqual(data.data.unmaskedValue, '+919900000105');

  const log = await AuditLog.findOne({ action: 'PII_UNMASKED', targetUser: publicUserId });
  assert.ok(log);
});

test('11. Vehicle verification and persistent PlatformConfig with version history', async () => {
  const vehicle = await Vehicle.create({
    owner: publicUserId,
    make: 'Maruti',
    model: 'Swift',
    year: 2023,
    color: 'White',
    vehicleType: 'hatchback',
    registrationNumber: 'GJ01AB1234',
    seatCapacity: 4,
    status: 'pending_verification',
  });

  const verRes = await fetch(`${baseUrl}/api/v1/admin/vehicles/${vehicle._id}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${verificationToken}` },
    body: JSON.stringify({ action: 'approve', reason: 'RC verified' }),
  });
  assert.strictEqual(verRes.status, 200);
  const verData = await verRes.json();
  assert.strictEqual(verData.data.vehicle.status, 'active');

  const cfgRes = await fetch(`${baseUrl}/api/v1/admin/config`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
    body: JSON.stringify({ maxSeatsPerRide: 5, reason: 'Standardize 5-seat cap' }),
  });
  assert.strictEqual(cfgRes.status, 200);
  const persisted = await PlatformConfig.getGlobal();
  assert.strictEqual(persisted.maxSeatsPerRide, 5);
  assert.ok(persisted.version >= 2);
});
