# Sahyān Firebase & Environment Configuration Guide

## 1. Architecture Overview

Sahyān separates identity verification from application data storage:

- **Firebase Authentication**: Phone OTP, Google Sign-In, Email/Password authentication, Email verification, and Firebase-managed password reset.
- **MongoDB (Authoritative Application Database)**: User profiles, roles, driver KYC status, suspension state, vehicles, rides, bookings, payment transactions, notifications, support tickets, and audit logs.
- **Synchronization**: `POST /api/v1/auth/firebase-sync` verifies the Firebase ID token server-side via Firebase Admin SDK and provisions or links the corresponding MongoDB `User` document without storing Firebase passwords or OTPs in MongoDB.

---

## 2. Firebase Console Setup (External Requirements)

1. Create separate Firebase projects for **Development** and **Production** (or configure Firebase Auth Emulator for local development).
2. Enable Authentication providers:
   - **Phone** (for academic testing without SMS billing, register fictional test phone numbers under *Sign-in method -> Phone -> Phone numbers for testing*, e.g. `+919876543210` with code `123456`).
   - **Google** (add Android SHA-1 and SHA-256 signing fingerprints in Project Settings).
   - **Email/Password**.
3. Download `google-services.json` into `frontend/android/app/google-services.json` (never commit this file; `frontend/android/app/build.gradle.kts` automatically applies the `com.google.gms.google-services` plugin when present).
4. Supply Flutter compile-time Firebase options via `--dart-define`:
   ```bash
   flutter run \
     --dart-define=API_BASE_URL=https://your-api-host/api/v1 \
     --dart-define=FIREBASE_PROJECT_ID=your-project-id \
     --dart-define=FIREBASE_ANDROID_API_KEY=your-android-api-key \
     --dart-define=FIREBASE_ANDROID_APP_ID=your-android-app-id \
     --dart-define=FIREBASE_MESSAGING_SENDER_ID=your-sender-id
   ```

---

## 3. Backend Firebase Admin SDK Setup

Configure one of the following in `backend/.env` (never commit real keys):

- `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json`
- OR `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`

In `NODE_ENV=production`, `verifyFirebaseIdToken` fails closed if Firebase Admin SDK is not initialized and strictly rejects mock tokens.

---

## 4. Push Notifications (FCM) Device Token Lifecycle

- Mobile clients register/refresh tokens via `POST /api/v1/notifications/device-token`.
- On account switch, the backend automatically disassociates the device token from the previous user.
- On logout (`POST /api/v1/auth/logout`), the client passes `{ fcmToken }` (or `{ allDevices: true }`) before clearing the bearer token so the backend removes the token, disconnects Socket.IO rooms, and revokes sessions.
- `backend/src/services/fcmService.js` dispatches multicast push notifications when Firebase Admin is configured and prunes unregistered tokens automatically.
