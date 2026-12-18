const mongoose = require('mongoose');
const dns = require('dns');

// Ensure reliable SRV record resolution on Windows for MongoDB Atlas
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (_) {}

let memoryServer = null;

/**
 * Ensures a development Super Admin exists ONLY when explicitly opted in via
 * AUTO_SEED_DEV_ADMIN=true in NODE_ENV=development with explicit credentials.
 * Never overwrites existing administrators or runs in production/test.
 */
async function ensureDevAdminExists() {
  if (process.env.NODE_ENV !== 'development') return;
  if (process.env.AUTO_SEED_DEV_ADMIN !== 'true') return;

  const adminEmail = (process.env.DEV_ADMIN_EMAIL || '').toLowerCase().trim();
  const adminPassword = process.env.DEV_ADMIN_PASSWORD || '';
  if (!adminEmail || !adminPassword) {
    console.warn(
      '[DEV SEED] AUTO_SEED_DEV_ADMIN=true ignored: DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD must both be set.'
    );
    return;
  }

  try {
    const User = require('../models/User');
    const existingAdmin = await User.findOne({
      role: { $in: ['admin', 'super_admin', 'safety_officer', 'support_lead'] },
    }).select('_id email role');

    if (!existingAdmin) {
      await User.create({
        name: 'Sahyān Super Admin',
        email: adminEmail,
        phone: process.env.DEV_ADMIN_PHONE || '+919900000001',
        password: adminPassword,
        role: 'super_admin',
        isVerified: true,
        accountStatus: 'active',
        authProvider: 'local',
      });
      console.log(`[DEV SEED] Created initial Super Admin: ${adminEmail}`);
    }
  } catch (seedErr) {
    console.warn(`[DEV SEED] Could not verify/create default admin: ${seedErr.message}`);
  }
}

function sanitizeDbHost(uri) {
  try {
    const parsed = new URL(uri.replace('mongodb+srv://', 'https://').replace('mongodb://', 'http://'));
    return parsed.host || 'configured-mongodb';
  } catch (_) {
    return 'configured-mongodb';
  }
}

const connectDB = async () => {
  const primaryUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sahyan';
  const allowFallback =
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_IN_MEMORY_DB_FALLBACK === 'true';

  try {
    const conn = await mongoose.connect(primaryUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await ensureDevAdminExists();
    return conn;
  } catch (error) {
    console.error(
      `Database Connection Error (${sanitizeDbHost(primaryUri)}): ${error.message}`
    );

    if (!allowFallback) {
      throw error;
    }

    console.warn(
      '[DEV DB FALLBACK - TEMPORARY] ALLOW_IN_MEMORY_DB_FALLBACK=true is active. Starting ephemeral in-memory MongoDB; data will NOT persist across restarts.'
    );
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri('sahyan');
    const memConn = await mongoose.connect(memUri);
    console.warn(
      `[DEV DB FALLBACK - TEMPORARY] Connected to in-memory MongoDB: ${memConn.connection.host}`
    );
    await ensureDevAdminExists();
    return memConn;
  }
};

const closeDB = async () => {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } finally {
    if (memoryServer) {
      await memoryServer.stop();
      memoryServer = null;
    }
  }
};

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.closeDB = closeDB;
module.exports.ensureDevAdminExists = ensureDevAdminExists;
