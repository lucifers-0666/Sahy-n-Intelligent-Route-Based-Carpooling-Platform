const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDB, closeDB, ensureDevAdminExists } = require('../src/config/db');
const User = require('../src/models/User');

test('Startup, DB fallback, readiness, and dev admin seeding regression', async (t) => {
  const originalUri = process.env.MONGODB_URI;
  const originalEnv = { ...process.env };

  t.after(async () => {
    process.env = { ...originalEnv };
    await closeDB();
  });

  await t.test('GET /api/v1/health/ready returns 503 when disconnected and 200 when connected', async () => {
    await closeDB();
    const server = app.listen(0);
    const port = server.address().port;
    try {
      const resDown = await fetch(`http://localhost:${port}/api/v1/health/ready`);
      const bodyDown = await resDown.json();
      assert.strictEqual(resDown.status, 503);
      assert.strictEqual(bodyDown.status, 'UNAVAILABLE');
      assert.strictEqual(bodyDown.database.connected, false);

      process.env.NODE_ENV = 'development';
      process.env.ALLOW_IN_MEMORY_DB_FALLBACK = 'true';
      process.env.AUTO_SEED_DEV_ADMIN = 'false';
      process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/sahyantest?serverSelectionTimeoutMS=200';
      await connectDB();

      const resReady = await fetch(`http://localhost:${port}/api/v1/health/ready`);
      const bodyReady = await resReady.json();
      assert.strictEqual(resReady.status, 200);
      assert.strictEqual(bodyReady.status, 'READY');
      assert.strictEqual(bodyReady.database.connected, true);
    } finally {
      server.close();
    }
  });

  await t.test('connectDB throws when fallback is disabled and URI is unreachable', async () => {
    await closeDB();
    process.env.NODE_ENV = 'development';
    process.env.ALLOW_IN_MEMORY_DB_FALLBACK = 'false';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/sahyantest?serverSelectionTimeoutMS=200';

    await assert.rejects(() => connectDB());
  });

  await t.test('connectDB starts ephemeral fallback only when explicitly enabled in non-prod and closeDB stops it', async () => {
    await closeDB();
    process.env.NODE_ENV = 'development';
    process.env.ALLOW_IN_MEMORY_DB_FALLBACK = 'true';
    process.env.AUTO_SEED_DEV_ADMIN = 'false';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/sahyantest?serverSelectionTimeoutMS=200';

    await connectDB();
    assert.strictEqual(mongoose.connection.readyState, 1);

    await closeDB();
    assert.strictEqual(mongoose.connection.readyState, 0);
  });

  await t.test('ensureDevAdminExists is a no-op in test or when AUTO_SEED_DEV_ADMIN !== true', async () => {
    await closeDB();
    process.env.NODE_ENV = 'development';
    process.env.ALLOW_IN_MEMORY_DB_FALLBACK = 'true';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/sahyantest?serverSelectionTimeoutMS=200';
    await connectDB();

    process.env.DEV_ADMIN_EMAIL = 'seed-noop@sahyan.test';
    process.env.DEV_ADMIN_PASSWORD = 'StrongTestPassword!123';

    process.env.AUTO_SEED_DEV_ADMIN = 'false';
    await ensureDevAdminExists();
    assert.strictEqual(await User.findOne({ email: 'seed-noop@sahyan.test' }), null);

    process.env.NODE_ENV = 'test';
    process.env.AUTO_SEED_DEV_ADMIN = 'true';
    await ensureDevAdminExists();
    assert.strictEqual(await User.findOne({ email: 'seed-noop@sahyan.test' }), null);
  });

  await t.test('ensureDevAdminExists creates super_admin when opted in and preserves existing admin', async () => {
    process.env.NODE_ENV = 'development';
    process.env.AUTO_SEED_DEV_ADMIN = 'true';
    process.env.DEV_ADMIN_EMAIL = 'seed-admin@sahyan.test';
    process.env.DEV_ADMIN_PASSWORD = 'StrongTestPassword!123';

    await ensureDevAdminExists();
    const created = await User.findOne({ email: 'seed-admin@sahyan.test' }).select('+passwordHash');
    assert.ok(created, 'Expected dev super_admin to be created');
    assert.strictEqual(created.role, 'super_admin');
    const originalHash = created.passwordHash;

    // Modify role and passwordHash, then re-run ensureDevAdminExists to verify no overwrite
    created.role = 'safety_officer';
    await created.save();
    process.env.DEV_ADMIN_PASSWORD = 'DifferentPassword!999';
    await ensureDevAdminExists();

    const reloaded = await User.findOne({ email: 'seed-admin@sahyan.test' }).select('+passwordHash');
    assert.strictEqual(reloaded.role, 'safety_officer');
    assert.strictEqual(reloaded.passwordHash, originalHash);

    await closeDB();
  });
});
