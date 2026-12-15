# Sahyān UI refinement report

Follow-up: [Authentication, profile and admin refinement](AUTH_PROFILE_ADMIN_REFINEMENT_REPORT.md) records the subsequent connected-phone checks and supersedes this first pass's device-verification limits.

Date: 13 December 2026

## Scope and references

This change set targets inaccurate displayed data, ride search and maps, the compact Home screen, and five-destination navigation. The approved emerald palette and official two-parallelogram logo are retained. No dependencies, services, deployment configuration, commits, or remote pushes were added.

Reviewed the supplied brief and compact Home reference, the ten existing mobile screenshots, and the eight administrator screenshots. Compared the Home screenshot directly with current source, then inspected search, map transport, journey summaries, profile ratings, reviews, notifications, navigation, authentication, and administrator branding references. Existing screenshots were treated as historical references. The shared ChatGPT conversation could not be retrieved in the initial review.

## Implemented changes

| Before | After | Why |
| --- | --- | --- |
| Default ratings around 4.8–4.92 and sample reviews | Unknown or zero-review ratings show Not rated; reviews load from the backend with loading, retry, and empty states | Avoid invented trust information |
| Offline review requests reported simulated success | Failures propagate; submission keeps the sheet and input available for retry; a real booking is required | A review is acknowledged only after the backend accepts it |
| Fixed environmental savings and percentile achievements | Removed the unsupported panel and breakdown | No documented user-specific calculation supported those claims |
| Curated routes displayed prices, match percentages, active driver counts, and speed claims | Home shows labelled route shortcuts without inventory claims; backend prices/counts use matching records, with null or zero for unavailable metrics | Distinguish route suggestions from actual ride availability |
| Corridor counts matched either endpoint | Both endpoints must match in the correct direction; scheduled rides with seats are included | Prevent unrelated rides from inflating counts |
| Demo notification messages populated production state and returned on network failures | Empty initial state, real backend results, visible loading/error/retry, and successful empty refreshes clear stale records | The Home badge no longer implies invented booking activity |
| Changed place names could retain old coordinates; missing destinations became Rajkot in map summaries | Changed endpoints clear stale coordinates; Home requires resolved places; results and empty states use the authoritative query | Prevent searches and maps from silently referring to different routes |
| All web maps used a test preview; custom tile code bypassed TLS certificate validation | Test previews apply only to widget tests; native/browser network transport uses Flutter Map; shared tile loading, failure, timeout, and retry states | Restore web rendering and meaningful recovery without weakening TLS |
| Expanded route preview animated an invented car and launched a demo ride | Removed simulated telemetry and demo-trip navigation; actual booking-based tracking remains | Route previews must not imply a real active journey |
| Map attribution could sit behind the result sheet; pickup recenter only displayed a snackbar | Map viewport follows sheet size; pickup control moves the map controller | Keep visible map attribution and make the control functional |
| Repeated branding, corridor badges, shortcut cards, and oversized search composition | One official brand header; compact location/date/passenger/search controls; route shortcuts below the primary task | Make Home easier to scan |
| Elevated central navigation action and fixed tiny labels | Compact five-destination bar, clear selected treatment, SafeArea spacing, wrapping labels, and reduced-motion-aware selection feedback | Preserve navigation with better accessibility and content clearance |

The compact location component retains autocomplete, map selection, GPS, clearing, swapping, and location coordinates. Map and clear actions are exposed through each field's options menu. Date/time and passenger routes, driver eligibility checks, active journey links, notifications, profile, and safety links remain connected.

Reused existing logo assets and iconography. Added no authored illustration assets or animation packages. Navigation selection uses a short transition; search press and role selection respect reduced-motion preferences. The primary search action can grow to keep enlarged text readable.

## Verification

- `dart analyze`: passed with no issues.
- `flutter test`: 518 tests passed. Includes map tile failure/retry recovery, truthful ratings and reviews, notification defaults and refresh behavior, query coordinate invalidation, route shortcut coordinates, radius-slider interaction, and existing functional/layout suites.
- `npm test` in backend: 312 tests passed.
- `flutter build apk --debug`: passed; output is `frontend/build/app/outputs/flutter-apk/app-debug.apk`.
- `flutter build web`: passed; output is `frontend/build/web`.
- `npm run build` in admin-web: passed.
- `git diff --check`: passed.

Updated obsolete tests that expected removed fabricated content. The Firebase production-security test still asserts rejection of mock tokens and now accepts either valid Firebase rejection message rather than one environment-specific wording.

Home/navigation coverage includes English, Gujarati, and Hindi at 320, 360, 393, and 412 logical pixels, plus 1.5x text scaling at 320. Existing navigation and other screen suites also exercise small layouts and larger text.

Build warnings observed: existing Firebase plugin Kotlin compatibility warnings, optional WebAssembly compatibility warnings, and the administrator bundle-size warning. These are separate from the normal JavaScript web build result.

## Updated screenshots

The actual widgets were rendered with bundled fonts and controlled academic fixtures, at 393 x 852 logical pixels and 2x capture density:

- `screenshots/refinement/home_en.png`
- `screenshots/refinement/home_gu.png`
- `screenshots/refinement/home_hi.png`

See `screenshots/refinement/README.md` for capture details and regeneration. Historical device screenshots were preserved. No AI-generated images were substituted for application captures.

## Verification limits and remaining brief scope

No Android phone or emulator was connected. The APK was built, but device GPS, keyboard behavior on hardware, live backend synchronization, live tile connectivity, and end-to-end sandbox payment/trip flows were not manually verified in this session. Deterministic tests cover tile success/error reporting and retry; these screenshots do not prove live map connectivity.

This is the requested data/search/Home/navigation refinement change set. It does not claim completion of every screen-level item in the broader attached brief: authentication composition, administrator permissions presentation, remaining mobile-route visual audits, and the complete populated/empty device screenshot matrix still require their own implementation and runtime review. Administrator source was not redesigned; its existing build was checked.

## Changed files

- `backend/src/controllers/reviewController.js`
- `backend/src/controllers/rideController.js`
- `backend/test/corridor_truthfulness.test.js`
- `backend/test/firebase_auth.test.js`
- `frontend/lib/core/services/sahyan_tile_provider.dart`
- `frontend/lib/core/widgets/rating_display.dart`
- `frontend/lib/core/widgets/sahyan_bottom_navigation.dart`
- `frontend/lib/features/bookings/presentation/screens/bookings_hub_screen.dart`
- `frontend/lib/features/home/presentation/screens/home_screen.dart`
- `frontend/lib/features/home/presentation/widgets/hero_search_card.dart`
- `frontend/lib/features/notifications/data/notifications_repository.dart`
- `frontend/lib/features/notifications/presentation/providers/notifications_provider.dart`
- `frontend/lib/features/notifications/presentation/screens/notifications_screen.dart`
- `frontend/lib/features/profile/presentation/screens/profile_safety_screen.dart`
- `frontend/lib/features/profile/presentation/screens/reviews_ratings_screen.dart`
- `frontend/lib/features/rides/domain/ride_model.dart`
- `frontend/lib/features/rides/presentation/rides_provider.dart`
- `frontend/lib/features/rides/presentation/screens/search_results_screen.dart`
- `frontend/lib/features/trip/data/review_repository.dart`
- `frontend/lib/features/trip/presentation/screens/live_ride_tracking_screen.dart`
- `frontend/lib/features/trip/presentation/widgets/rate_trip_sheet.dart`
- `frontend/lib/l10n/app_en.arb`
- `frontend/lib/l10n/app_gu.arb`
- `frontend/lib/l10n/app_hi.arb`
- `frontend/lib/l10n/generated/app_localizations.dart`
- `frontend/lib/l10n/generated/app_localizations_en.dart`
- `frontend/lib/l10n/generated/app_localizations_gu.dart`
- `frontend/lib/l10n/generated/app_localizations_hi.dart`
- `frontend/lib/shared/models/user_model.dart`
- `frontend/lib/shared/widgets/full_screen_route_map_sheet.dart`
- `frontend/lib/shared/widgets/journey_location_card.dart`
- `frontend/lib/shared/widgets/sahyan_map_tiles.dart`
- `frontend/lib/shared/widgets/sahyan_route_map.dart`
- `frontend/test/core/floating_nav_test.dart`
- `frontend/test/core/map_provider_upgrade_test.dart`
- `frontend/test/core/map_tile_recovery_test.dart`
- `frontend/test/core/theme_bento_ui_test.dart`
- `frontend/test/features/bookings/bookings_hub_overhaul_test.dart`
- `frontend/test/features/home/hero_search_card_redesign_test.dart`
- `frontend/test/features/home/location_text_alignment_test.dart`
- `frontend/test/features/home/refinement_regression_test.dart`
- `frontend/test/features/messaging/chat_messaging_test.dart`
- `frontend/test/features/rides/ride_model_resilience_test.dart`
- `screenshots/refinement/README.md`
- `screenshots/refinement/home_en.png`
- `screenshots/refinement/home_gu.png`
- `screenshots/refinement/home_hi.png`
