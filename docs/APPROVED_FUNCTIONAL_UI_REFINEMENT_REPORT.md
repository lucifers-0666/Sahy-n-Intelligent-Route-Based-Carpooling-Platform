# Approved functional and UI refinement

User approval covered functional fixes first, followed by the remaining UI refinements. Changes remain local. No Git push, deployment, staging, or commit was performed.

## Page changes

| Page or feature | Change |
| --- | --- |
| Payment checkout | Read-only server quote supplies contribution, actual platform fee, toll and total. Loading and retry replace invented fees. Changed order amounts stop verification. Acknowledged payment refreshes the booking before success. Sandbox payment remains explicitly labelled. |
| Messages and conversation | Removed sample conversations and fake successful sends. Empty server results clear old lists. Failed sends retain the draft; only the server acknowledgement adds a sent message. Calls use the actual conversation phone number through the native dialer. |
| Active journey and tracking | Retained booking context for chat, call, safety and sharing. Sharing contains route/vehicle details, excludes the boarding PIN, and does not claim to provide a public live-tracking link. Tracking tilt control remains separate from calling. |
| Safety Center and Trip Safety | Consistent compact cards, real support-ticket creation, actual ticket status and saved contacts. Removed simulated report confirmation. |
| SOS sheet | Separate emergency dialer and app-alert actions. Uses an actual GPS fix only when permission already exists; unknown coordinates stay unknown. Success requires a persisted incident reference. No claim that emergency services were called. |
| Booking Request, Cancel Booking, Ride Published | Missing context shows a useful recovery state instead of an invented booking or published ride. Guarded background booking refresh against missing data. |
| Legacy authentication page | Routes its presentation through the existing real login screen; removed hardcoded credential behaviour. |
| Profile and safety profile | Actual identity, rating, driver status and contact count. Correct links to account pages. Real JSON account export with honest fallback; no fabricated PDF, identity numbers, environmental totals or activity metrics. |
| Privacy and Permissions | Displays actual device permission/biometric availability and saved account choices. No permission is shown as granted without a device result. Refreshes on returning to the app. |
| Settings | Notification, ride alert, marketing and location-sharing choices persist through the backend. Failed saves retain previous choices. Turning off driver sharing stops its active stream. Existing biometric lock remains service-backed. |
| Saved Places | Account-backed add/remove, validation, confirmation and offline recovery. Removed seeded addresses. |
| Payment Methods | Account-backed preferred UPI addresses and default selection, with validation and error recovery. Saving an address does not claim gateway verification. |
| Payout Account and Driver Contributions | Removed simulated bank-account saves and invented payouts. Clearly states automatic bank payout is unavailable; driver view uses the actual received-transaction ledger. |
| Driver Onboarding | Uploads the selected JPEG/PNG bytes, validates size/type on the server, and displays success only after acknowledgement. Removed fabricated document URL and default future expiry. Licence expiry is optional and validated when supplied. Document-format chips wrap at narrow widths. |
| Offer Ride and vehicle forms | More compact spacing, clearer contribution/comfort copy, retained fields and validation, and submission busy guards for vehicle forms. |
| Personal Details, Edit Profile and Emergency Contacts | Retained real account operations; reviewed responsive layouts. Shortened photo action and fixed enlarged-text overflow. |
| Help and Support | Actual selected booking only, searchable help topics, real ticket creation/list/replies and native email action. Removed a hardcoded recent journey and unconditional refund claims. |
| Support Tickets and Ticket Detail | Wrapping references, status and timestamps avoid narrow-screen overflow. Existing real reply/resolve operations remain. |
| Administrator operational tables | Contained horizontal scrolling, keyboard focus and wrapping headers/cells. Native alert dialogs replaced with dismissible accessible in-page errors; drafts remain after failure. |
| Administrator tickets, transactions, disputes and fraud lists | Preserves the backend response envelope so records, pagination, counts and financial metrics are not discarded by API unwrapping. |
| Administrator document review | Removed stock document images and invented licence fallback; absent documents show an explicit empty state. |
| Administrator emergency incident | Handles null location without crashing, hides map links when unknown, removes invented route/driver details and GPS accuracy. Contact logging does not claim automatic police dispatch or vehicle locking. |

## Backend and verification scope

- Checkout quote enforces booking ownership and creates no order.
- Saved travel settings validate types, limits, duplicate identifiers and preferred-address selection, and are scoped to the authenticated account.
- Driver-document upload validates image signatures and size. Approved documents require support to replace.
- SOS records are persisted before confirmation; coordinates are validated and ride association requires participation. The report model now accepts the SOS category used by the handler.
- Account export includes the new preferences; anonymization clears saved places, payment addresses and licence personal fields.
- Backend tests run against disposable MongoDB and clear external SMS/payment credentials. The test OTP provider never sends a real SMS, even if credentials exist in the environment. Production fail-closed behaviour remains tested.

## Validation evidence

Final results and phone preservation evidence are recorded alongside the [updated screenshot index](../screenshots/refinement/APPROVED.md).

Important limits: controlled phone fixtures verify real Flutter rendering on the device without touching account data, GPS, payment providers, external dialer/email/share applications or document pickers. They do not certify live SMS delivery, production gateway settlement, real emergency response or live map/GPS connectivity. English copy remains on some secondary screens, as in the previous phase; a complete translation pass is not claimed. Automatic bank payouts, PDF licence upload and public live-tracking links remain explicitly unavailable.
