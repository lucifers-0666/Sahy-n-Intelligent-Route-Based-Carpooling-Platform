const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../src/models/User');

async function ensureAdmin() {
  try {
    if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force-prod')) {
      console.error('[Admin Setup] Refusing to run in production without --force-prod.');
      process.exit(1);
    }

    const adminEmail = (process.env.DEV_ADMIN_EMAIL || '').toLowerCase().trim();
    const plainPassword = process.env.DEV_ADMIN_PASSWORD || '';
    if (!adminEmail || !plainPassword) {
      console.error(
        '[Admin Setup] DEV_ADMIN_EMAIL and DEV_ADMIN_PASSWORD must be set in backend/.env or environment.'
      );
      process.exit(1);
    }

    console.log('[Admin Setup] Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sahyan');
    console.log('[Admin Setup] Connected to MongoDB.');

    const shouldReset = process.argv.includes('--reset');
    let admin = await User.findOne({ email: adminEmail }).select('+password');

    if (!admin) {
      console.log('[Admin Setup] Creating root Super Admin user...');
      admin = await User.create({
        name: 'Sahyān SuperAdmin',
        email: adminEmail,
        phone: process.env.DEV_ADMIN_PHONE || '+919999988888',
        password: plainPassword,
        role: 'super_admin',
        city: 'Ahmedabad',
        isVerified: true,
        accountStatus: 'active',
        capabilities: { canRide: true, canDrive: true },
      });
      console.log('[Admin Setup] Super Admin created with ID:', admin._id);
    } else if (shouldReset) {
      console.log('[Admin Setup] --reset passed; updating password for existing admin:', adminEmail);
      admin.password = plainPassword;
      admin.isVerified = true;
      await admin.save();
      console.log('[Admin Setup] Password updated; existing role/permissions preserved:', admin.role);
    } else {
      console.log(
        `[Admin Setup] Admin user ${adminEmail} already exists (role: ${admin.role}). Preserving existing credentials and permissions. Pass --reset to rotate password.`
      );
    }

    await mongoose.disconnect();
    console.log('[Admin Setup] Done.');
    process.exit(0);
  } catch (err) {
    console.error('[Admin Setup] Error:', err.message);
    process.exit(1);
  }
}

ensureAdmin();
