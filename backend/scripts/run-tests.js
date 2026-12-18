const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('node:child_process');

// Never fall back to a developer or production database or external providers during tests.
(async () => {
  const database = await MongoMemoryServer.create();
  try {
    const env = {
      ...process.env,
      NODE_ENV: 'test',
      MONGODB_URI: database.getUri('sahyan_isolated_tests'),
      PAYMENT_MODE: 'sandbox',
      ALLOW_IN_MEMORY_DB_FALLBACK: 'false',
      AUTO_SEED_DEV_ADMIN: 'false',
    };
    for (const key of [
      'FAST2SMS_API_KEY',
      'TWILIO_ACCOUNT_SID',
      'TWILIO_AUTH_TOKEN',
      'TWILIO_PHONE_NUMBER',
      'TWO_FACTOR_API_KEY',
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'RESEND_API_KEY',
      'SENDGRID_API_KEY',
      'FIREBASE_PRIVATE_KEY',
      'FIREBASE_CLIENT_EMAIL',
      'GOOGLE_APPLICATION_CREDENTIALS',
    ]) {
      env[key] = '';
    }
    const child = spawn(process.execPath, ['--test', '--test-concurrency=1'], {
      env,
      stdio: 'inherit',
    });
    process.exitCode = await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('exit', (code) => resolve(code ?? 1));
    });
  } finally {
    await database.stop();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
