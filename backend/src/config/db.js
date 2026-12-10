const mongoose = require('mongoose');
const dns = require('dns');

// Ensure reliable SRV record resolution on Windows for MongoDB Atlas
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (_) {}

let memoryServer = null;

/**
 * Ensures at least one verified admin user exists in non-production environments
 * so the Admin Operations Console can always be accessed during local development.
 */
async function ensureDevAdminExists() {
  if (process.env.NODE_ENV === 'production') return;

  try {
    const User = require('../models/User');
    const existingAdmin = await User.findOne({
      role: { $in: ['admin', 'super_admin', 'safety_officer', 'support_lead'] },
    }).select('_id email role');

    if (!existingAdmin) {
      const adminEmail = (process.env.DEV_ADMIN_EMAIL || 'admin@sahyan.app').toLowerCase().trim();
      const adminPassword = process.env.DEV_ADMIN_PASSWORD || 'Admin@123456';

      await User.create({
        name: 'Sahyān Super Admin',
        email: adminEmail,
        phone: '+919900000001',
        password: adminPassword,
        role: 'super_admin',
        isVerified: true,
        accountStatus: 'active',
        authProvider: 'local',
      });
      console.log(`[DEV SEED] Created default Super Admin: ${adminEmail}`);
    }
  } catch (seedErr) {
    console.warn(`[DEV SEED] Could not verify/create default admin: ${seedErr.message}`);
  }
}

const connectDB = async () => {
  const primaryUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sahyan';
  try {
    const conn = await mongoose.connect(primaryUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    await ensureDevAdminExists();
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);

    if (process.env.NODE_ENV !== 'production') {
      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create();
        const memUri = memoryServer.getUri('sahyan');
        const memConn = await mongoose.connect(memUri);
        console.warn(`[DEV DB FALLBACK] Connected to in-memory MongoDB: ${memConn.connection.host}`);
        await ensureDevAdminExists();
        return;
      } catch (memErr) {
        console.error(`In-Memory MongoDB Fallback Failed: ${memErr.message}`);
      }
    }
  }
};

module.exports = connectDB;
