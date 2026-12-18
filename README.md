# Sahyān (सह्यान) — Intelligent Route-Based Carpooling Platform

[![Backend Test Suite](https://img.shields.io/badge/Backend%20Tests-325%20Passed-0B5D4B?style=flat-square&logo=node.js)](backend/)
[![Frontend Test Suite](https://img.shields.io/badge/Frontend%20Tests-649%20Passed-0B5D4B?style=flat-square&logo=flutter)](frontend/)
[![Admin UI Tests](https://img.shields.io/badge/Admin%20Playwright-16%20Passed-0B5D4B?style=flat-square&logo=playwright)](admin-web/)
[![Dart Analyzer](https://img.shields.io/badge/Dart%20Analyzer-0%20Issues-brightgreen?style=flat-square&logo=dart)](frontend/)
[![Architecture](https://img.shields.io/badge/Architecture-REST%20%2B%20Socket.IO%20%2B%20OSRM-0B5D4B?style=flat-square)](docs/LOCATION_SETUP.md)

Sahyān (सह्यान) is a route-based peer-to-peer carpooling platform connecting vehicle owners travelling along predetermined highway corridors with passengers heading along the same route. By sharing unoccupied vehicle seats, drivers and passengers equitably distribute travel fuel and toll contributions, lowering carbon emissions and congestion without commercial on-demand taxi exploitation.

---

## Key Features and Capabilities

- Intelligent Route Matching Engine: Polyline geometry evaluation, cross-track displacement analysis, and multi-factor scoring (route overlap, detour deviation, departure time compatibility, driver reliability) producing deterministic Route Match Scores (0-100%).
- Free and Open-Source Geospatial Architecture: Powered by FlutterMap, OpenStreetMap raster tiles, real road network geometry via OSRM (Open Source Routing Machine), Nominatim reverse geocoding, and Geolocator GPS tracking. Zero proprietary Google Maps API keys or billing cards required.
- Real-Time GPS Telematics: Vehicle telemetry streaming over authenticated, ride-scoped Socket.IO rooms with bearing rotation, off-route detection, and dynamic ETA recomputation.
- Atomic Seat Inventory: MongoDB transaction-managed booking allocations preventing overbooking and race conditions during concurrent seat requests.
- Payment Sandbox Simulation: Academic contribution checkout splitting base ride contribution, platform trust fee, and FASTag toll allocation with automated driver escrow settlement upon trip completion.
- Digital Boarding Pass: 4-digit cryptographically verified PIN handshake between passenger and driver before trip departure.
- Safety Center and Emergency Response: Direct phone dialer launcher for National Emergency (112) and trusted emergency contacts, plus ride-scoped SOS incident persistence to the Admin Safety Center.
- In-App Contextual Messaging and Reviews: Ride-authorized direct communication channels and bilateral post-trip ratings.
- Web Admin Moderation Dashboard: Operations portal for driver document verification, ride auditing, and user moderation.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Mobile & Web Client | Flutter 3.x, Dart, Riverpod, GoRouter, FlutterMap, latlong2, Geolocator, Firebase Auth, Google Sign-In |
| Admin Web Console | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Socket.IO Client |
| Backend Core | Node.js, Express.js REST API, Socket.IO Real-Time Engine, Firebase Admin SDK (v14), JWT, bcryptjs |
| Geospatial Routing | OSRM (Open Source Routing Machine), Nominatim OpenStreetMap Geocoding |
| Database | MongoDB (Mongoose ODM with 2dsphere Geospatial Indexing) + `mongodb-memory-server` dev fallback |
| Design System | Sahyān Luxury Light / Bento UI (Deep Emerald `#0B5D4B`, Soft Mint `#A7E8D2`, Light Surface `#F2F7F4`, Plus Jakarta Sans) |

---

## Physical Android Device Networking Setup

For local development on a physical Android handset connected via USB:

1. Enable USB Debugging on your Android device (Settings > Developer Options > USB Debugging).
2. Connect your phone to your computer via USB.
3. Verify ADB detection:
   ```bash
   adb devices
   ```
4. Reverse port 5000 so the phone accesses your workstation's Express backend at localhost:
   ```bash
   adb reverse tcp:5000 tcp:5000
   ```
5. Ensure the backend is running on port 5000. The frontend automatically connects to `http://127.0.0.1:5000/api/v1` and Socket.IO at `http://127.0.0.1:5000`.

---

## Repository Structure

```
Sahyān_MCA_APP/
├── backend/                   # Node.js & Express.js REST + Socket.IO Server
│   ├── scripts/               # Demo corridor seed scripts
│   ├── src/
│   │   ├── config/            # Database (with dev fallback) & Firebase Admin v14 config
│   │   ├── controllers/       # Auth, Rides, Bookings, Vehicles, Payments, Admin, Notifications, Tickets
│   │   ├── middleware/        # Dual-mode Auth (JWT + Firebase), RBAC, Rate Limiter & Error Handlers
│   │   ├── models/            # 11 Mongoose models (User, Vehicle, Ride, Booking, PaymentTransaction, etc.)
│   │   ├── routes/            # REST API v1 route definitions
│   │   ├── services/          # Route Match Engine, OSRM, Nominatim, OTP, Email, FCM & Socket.IO
│   │   └── utils/             # Polyline & Geometric algorithms
│   └── test/                  # 325 Automated Unit & Integration Tests
│
├── frontend/                  # Flutter Cross-Platform Mobile & Web Application
│   ├── lib/
│   │   ├── app/               # Router, Theme (AppColors, AppRadii, AppTypography) & Global Providers
│   │   ├── core/              # Network (ApiClient, SocketClient), Localization & Design System
│   │   ├── features/          # Auth (Google/OTP/Email), Rides, Bookings, Trip, Payments, Messaging, Vehicles
│   │   └── shared/            # Bento Grid Widgets, FlutterMap (SahyanRouteMap), SahyanLogo
│   └── test/                  # Widget, Layout, Telematics, Route & Responsive Tests
│
├── admin-web/                 # React + TypeScript + Vite Admin Operations Console
│   └── src/
│       ├── components/        # CorridorMapWidget, DriverKycDrawer, SosIncidentModal, AuditLogsTab, etc.
│       ├── context/           # Admin AuthContext & RBAC session state
│       ├── screens/           # LoginScreen, DashboardScreen
│       └── services/          # Typed Admin API client & Socket.IO telemetry
│
├── scripts/                   # Project utility scripts (launcher icons, emulator helper)
├── docs/                      # Architecture, API, Database, Firebase & MCA SRS Documentation
│   ├── SAHYAN_MCA_PROJECT_REPORT.docx
│   ├── SAHYAN_MCA_PROJECT_REPORT.pdf
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── FIREBASE_SETUP_GUIDE.md
│   ├── GPS_ARCHITECTURE.md
│   ├── LOCATION_SETUP.md
│   └── SYSTEM_ARCHITECTURE.md
└── firebase.json              # Firebase Auth provider config (no-cost Spark plan)
```

---

## Quick Start Guide

### Prerequisites
- Node.js (v18+) & npm
- Flutter SDK (3.24+) & Dart SDK
- MongoDB instance (Local or Atlas URI)
- Android SDK & ADB (for physical device development)

### 1. Backend Setup & Tests
```bash
cd backend
npm install
cp .env.example .env
npm run dev

# Run all 325 automated backend tests
npm test
```

### 2. Frontend Setup & Build
```bash
cd frontend
flutter pub get

# Verify zero analyzer warnings
dart analyze lib

# Run all 649 frontend unit, widget, and responsive tests
flutter test

# Build Android Debug APK
flutter build apk --debug
```

### 3. Admin Web Console Setup
```bash
cd admin-web
npm install
npm run dev
```
- Opens at `http://localhost:3000` (proxies `/api` and `/socket.io` to `http://127.0.0.1:5000`).
- **Database Fallback**: Ephemeral in-memory MongoDB fallback is disabled by default (`ALLOW_IN_MEMORY_DB_FALLBACK=false`). In local non-production development without a persistent MongoDB instance, set `ALLOW_IN_MEMORY_DB_FALLBACK=true` explicitly in `backend/.env`.
- **Admin Initialization**: Automatic admin seeding is disabled by default. To bootstrap an initial Super Admin in `development`, either set `AUTO_SEED_DEV_ADMIN=true`, `DEV_ADMIN_EMAIL`, and `DEV_ADMIN_PASSWORD` in `backend/.env`, or run `node scripts/ensure_admin.js` from `backend/`.

---

## Verification and Test Summary

- Backend Test Suite (`npm test`): 325 Passed / 0 Failed (isolated `mongodb-memory-server` / `MongoMemoryReplSet` and mocked Firebase Admin in test env)
- Frontend Test Suite (`flutter test`): 649 Passed / 0 Failed (includes Light/Dark/System theme & onboarding coverage)
- Dart Analyzer (`flutter analyze`): 0 Issues Found
- Admin Web UI (`npm run test:ui`): 16 Passed / 0 Failed (Playwright responsive & RBAC UI suite)
- Admin Web (`npm run lint` & `npm run build`): TypeScript check and Vite production bundle passed with 0 errors
- Production Map Architecture: FlutterMap + OpenStreetMap + OSRM + Nominatim (Zero Google Maps dependencies)
- Official Branding: SVG single source of truth (`sahyan_symbol.svg`, `sahyan_logo_primary.svg`) rendered via `flutter_svg`

## Operational Mode & External Dependencies Disclosure

- **Payments & Payouts**: Explicitly isolated in `PAYMENT_MODE=sandbox` by default (simulated escrow and ledger settlement, no real money movement). Live Razorpay checkout/refunds require `PAYMENT_MODE=live`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`.
- **OTP & Email Delivery**: Production mode fails closed if no external SMS (`FAST2SMS_API_KEY`, `TWILIO_*`, `TWO_FACTOR_API_KEY`) or transactional email (`RESEND_API_KEY`, `SENDGRID_API_KEY`) credentials are configured.
- **Admin Corridor Telemetry**: Driven by live MongoDB `Ride` queries and active Socket.IO room state via `/api/v1/admin/corridor-telemetry` with masked driver PII.

---

## Project Documentation
- [MCA Project Report / SRS (DOCX)](docs/SAHYAN_MCA_PROJECT_REPORT.docx) & [PDF](docs/SAHYAN_MCA_PROJECT_REPORT.pdf)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Firebase Setup Guide](docs/FIREBASE_SETUP_GUIDE.md)
- [Location & Routing Setup](docs/LOCATION_SETUP.md) & [GPS Architecture](docs/GPS_ARCHITECTURE.md)
- [Asset Licenses](docs/ASSET_LICENSES.md)

License: MIT License.
