const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const fs = require('fs');

let initialized = false;
let mockMode = false;

function initFirebase() {
  if (initialized) {
    return { getApps, getAuth };
  }

  try {
    // 1. Check for inline JSON service account or file path
    if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const val = process.env.FIREBASE_SERVICE_ACCOUNT_KEY.trim();
      let serviceAccount;
      if (val.startsWith('{')) {
        serviceAccount = JSON.parse(val);
      } else if (fs.existsSync(val)) {
        serviceAccount = JSON.parse(fs.readFileSync(val, 'utf8'));
      }

      if (serviceAccount) {
        if (getApps().length === 0) {
          initializeApp({
            credential: cert(serviceAccount),
          });
        }
        initialized = true;
        return { getApps, getAuth };
      }
    }

    // 2. Check for discrete environment variables
    if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      if (getApps().length === 0) {
        initializeApp({
          credential: cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });
      }
      initialized = true;
      return { getApps, getAuth };
    }

    // 2b. Initialize with Project ID for public JWKS ID token verification (no-cost Spark setup)
    if (process.env.FIREBASE_PROJECT_ID && process.env.NODE_ENV !== 'test') {
      if (getApps().length === 0) {
        initializeApp({
          projectId: process.env.FIREBASE_PROJECT_ID,
        });
      }
      initialized = true;
      return { getApps, getAuth };
    }

    // 3. Check for Application Default Credentials or existing apps
    if (getApps().length > 0) {
      initialized = true;
      return { getApps, getAuth };
    }

    // 4. Default initialize if standard GOOGLE_APPLICATION_CREDENTIALS exists
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      initializeApp();
      initialized = true;
      return { getApps, getAuth };
    }

    // 5. In test or non-production development without keys, enable mock verification
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Firebase Admin SDK credentials are required in production.');
    }
    mockMode = true;
    initialized = true;
    console.warn('[Firebase Admin Notice] No Firebase credentials found. Running in mock/development mode.');
    return { getApps, getAuth };
  } catch (error) {
    mockMode = true;
    initialized = true;
    console.warn(`[Firebase Admin Notice] Initialization error (${error.message}). Running in mock/development mode.`);
    return { getApps, getAuth };
  }
}

/**
 * Verifies a Firebase ID token.
 * In production, uses admin.auth().verifyIdToken(token).
 * In mock mode (tests/local dev without credentials), validates fictional test tokens.
 */
async function verifyFirebaseIdToken(token) {
  initFirebase();

  if (!token || typeof token !== 'string') {
    throw new Error('Token must be a non-empty string');
  }

  // Support simulated/mock token ONLY in non-production test/dev environments
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd && (mockMode || process.env.NODE_ENV === 'test' || token.startsWith('mock_firebase_'))) {
    if (token === 'expired_token' || token === 'mock_firebase_expired') {
      const err = new Error('Firebase ID token has expired');
      err.code = 'auth/id-token-expired';
      throw err;
    }
    if (token === 'invalid_token' || token === 'mock_firebase_invalid') {
      const err = new Error('Firebase ID token is invalid');
      err.code = 'auth/argument-error';
      throw err;
    }

    // Extract mock payload or return realistic simulated Firebase claims
    if (token.startsWith('mock_firebase_')) {
      const parts = token.split('_');
      const uid = parts[2] || 'test_firebase_uid_123';
      const email = parts[3] ? `${parts[3]}@example.com` : 'firebase.test@example.com';
      const phone = parts[4] || '+919999999999';
      return {
        uid,
        email,
        email_verified: true,
        phone_number: phone,
        name: 'Test Firebase User',
        picture: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb',
        firebase: {
          sign_in_provider: 'google.com',
        },
      };
    }
  }

  if (getApps().length > 0) {
    return await getAuth().verifyIdToken(token);
  }

  throw new Error('Firebase Admin SDK is not configured with service credentials.');
}

module.exports = {
  initFirebase,
  verifyFirebaseIdToken,
  isMockMode: () => mockMode,
};
