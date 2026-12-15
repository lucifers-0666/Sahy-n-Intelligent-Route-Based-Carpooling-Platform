# Ride, booking and journey refinements

This pass follows section 12 and the ride-detail requirements of the supplied refinement brief. Changes remain local.

| Before | After |
| --- | --- |
| Ride details reused any selected route match and supplied a fixed distance/duration when missing. | Match details must belong to the displayed ride. Missing metrics are identified as unavailable. |
| Driver journey showed invented passengers, speed, arrival, progress and escrow totals. | Compact route overview, actual location-sharing startup state, and server-backed passenger manifest with loading, retry and empty states. Contributions use actual accepted/completed bookings. |
| Boarding PINs were derived from booking IDs or a fixed fallback; network failures could pass a local comparison. | Only server credentials are displayed for eligible accepted, paid, unlocked bookings. Driver verification requires server confirmation. |
| Web and missing-ID tracking started a moving simulation. | Real socket updates on phone and web, waiting/stale states, source timestamps, and no moving demo vehicle. Missing coordinates do not become a Gujarat route. |
| Journey completion and receipts supplied sample names, amounts and environmental savings. | Selected journey data, truthful payment status, no fixed CO2 claims, and explicit no-selection states. |
| Long status labels and ticket details overflowed at narrow widths. | Flexible badges, wrapping boarding controls, compact cards and responsive receipt rows. |
| Sandbox checkout included a real escrow protection claim. | Explicit demonstration wording; booking actions open checkout for its actual breakdown. |

Booking approval, seat allocation, cancellation, checkout, boarding, tracking, safety routes and review services retain their existing APIs. Journey completion now keeps the screen retryable on server failure and uses the returned completed ride.

## Verification

- `dart analyze`: no issues found.
- Backend `npm test`: 312 passed.
- Full `flutter test`: 571 passed. The new refinement suite contributes 52 checks; an additional regression covers stale route-match selection.
- New widget cases cover 320, 360, 393 and 412 logical pixels at 1.5x text, missing/locked/unpaid/cancelled PIN eligibility, server verification failure and retained booking details after refresh failure.
- A regression case checks that a selected match from another ride is ignored.
- `git diff --check` for the changed journey sources: passed.

## Phone scope and preservation

The runner targets only `com.sahyan.sahyan` on the explicitly selected device. Fixtures use in-memory academic records and prohibit booking/account mutations. They do not request GPS, issue payments, submit production boarding PINs, or alter app preferences.

The runner builds locally, installs with `adb install -r`, starts only Sahyan, discovers the VM URL through logs filtered to Sahyan's PID, and invokes the Dart integration driver directly. It does not give Flutter's app manager installation/uninstallation control or use its unscoped device log reader. It compares the package UID/first-install identity and hashes of known app-owned preference files before and after the fixture run. Preference contents and credentials are never printed. Finally it restores the normal `lib/main.dart` build through another update-only install.

Device captures are the actual app's Flutter surface rendered on the connected phone, with controlled academic data. Maps in the test binding use the existing schematic preview. These captures verify layout, not live tile connectivity, backend availability, real GPS, settlement or emergency response. The three locale captures verify rendering with the supported locale configurations; existing untranslated journey copy remains English.


The first device attempt lost its VM connection before returning captures. The runner verified unchanged installation identity and preference hashes and restored the normal application. This attempt is retained in `screenshots/refinement/journey-phone-test.log`; it is not counted as a pass.

## Device result

The final `journey_ui_device_test` run passed on the connected Android phone and saved 27 screenshots: nine actual screens in each supported locale configuration. The normal debug application was rebuilt and restored successfully. Package identity and the checked preference hashes matched both after fixtures and after restoration; Sahyan was confirmed foregrounded again. No uninstall, data clear, preference change, production transaction, Git staging, commit or push was performed during this pass.

Evidence:

- [Screenshot index](../screenshots/refinement/JOURNEYS.md).
- [Final phone test and preservation log](../screenshots/refinement/journey-phone-verified-test.log).
- [Full Flutter test log](../screenshots/refinement/journey-full-flutter-test.log).
- [Backend test log](../screenshots/refinement/journey-backend-test.log).
- [Analysis log](../screenshots/refinement/journey-analysis.log).

Screenshot review prompted a final tracking adjustment: the contact dock now occupies its own scaffold area, map controls stay above it, and the waiting indicator uses readable white text. No unavailable distance is displayed with a unit or a guessed corridor. The APK builds succeeded; existing Firebase/Kotlin migration warnings remain build warnings.

A separate retry encountered an app-start timing issue before the driver connected. The runner's PID polling now handles an initially absent process. It restored the normal application with unchanged preference hashes; that retry is not counted as a pass.
