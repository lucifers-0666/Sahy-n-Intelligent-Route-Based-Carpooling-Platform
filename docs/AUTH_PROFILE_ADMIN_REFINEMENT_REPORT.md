# Authentication, profile and admin refinement

Date: 13 December 2026

## Delivered behavior

| Before | After | Purpose |
| --- | --- | --- |
| Welcome illustration cropped the road sign and vehicle; route badge resembled availability | Entire bundled illustration fits beneath a clear brand/language header; route explicitly labelled illustrative | Preserve the artwork and distinguish examples from ride inventory |
| Decorative route lines crossed authentication fields | Shared uninterrupted authentication surface with theme-appropriate system-bar styling | Keep labels, fields and validation readable |
| Sign-in submit action separated from inputs by a large empty area | Primary action follows its inputs in the keyboard-aware scroll view | Keep the next step close and reachable |
| Heavy resting outlines and single-color Google G | Lighter resting field treatment with strong focus/error states; locally bundled, unmodified Google G asset | Preserve field validation while improving visual consistency |
| Registration helper promised tax receipts; progress was a nested pill | Concise account-related helper copy in all three locale files; progress wraps naturally without the outer pill | Remove unsupported claims and fit smaller screens |
| Oversized profile identity card repeated contact information | Compact avatar/name/actual verification/rating header with explicit edit action; contact information appears in verification rows | Improve density and accommodate long content |
| Profile earning language and repeated icon boxes | Cost-sharing language and simpler section/list treatments | Align with Sahyān's existing carpooling scope |
| Admin loading used a letter placeholder | Official master mark reused by loading, login and sidebar | Maintain brand geometry |
| Sidebar occupied fixed space with weak selection semantics | Desktop collapse/expand, labelled controls, selected-page semantics, retained permission filtering and anchored account controls | Improve navigation without changing access rules |
| Raw staff roles and dense permission badges | Readable role names, legacy-role labels, grouped/searchable permissions and expandable read-only summaries | Make administrative access understandable while preserving stored keys |
| Permission editor relied on technical keys alone | Human-readable labels, original keys as secondary detail, selected counts and sticky save action | Preserve authorization and editing functionality |
| Staff list lacked quick filtering | Name/email/role search, account-status filter and reset | Find actual staff records without adding fake records |
| Date-range selector fetched the same default statistics | Existing days query reaches the backend; refresh retains the chosen range and stale responses cannot overwrite it | Make displayed periods correspond to the data |
| Search showed weak loading/error feedback and stale responses | Loading/empty/error states, clear and Escape controls, stale-response cancellation and permission-aware result groups | Keep search responsive and authorized |
| Admin profile and health tabs could overflow narrow widths | Internally scrollable tabs, wrapping identity details and readable uptime | Preserve controls on smaller screens |

Authentication methods, password visibility, validators, driver eligibility, account routes, backend APIs, MongoDB models, route matching and administrative permission identifiers remain in place. The statistics adapter now passes an already-supported query parameter. No new production services or paid libraries were added.

The Google asset is the unmodified download linked from [Google's sign-in branding guidance](https://developers.google.com/identity/branding-guidelines). Its provenance is recorded in `frontend/assets/branding/GOOGLE_BRANDING.md`. Sahyān's palette and master geometry are unchanged.

## Actual checks

| Check | Result |
| --- | --- |
| dart analyze | Passed; no issues |
| flutter test | 518 tests passed |
| backend npm test | 312 tests passed |
| admin npm run test:ui | 13 browser checks passed |
| Android device UI flow | Passed on the connected CPH2491, Android 16 |
| flutter build apk --debug --target lib/main.dart | Passed; normal build installed and launched on the phone |
| flutter build web | Passed |
| admin npm run build | Passed |
| git diff --check | Passed |

The browser checks cover the date-range query and refresh, staff filtering, desktop collapse, system-role immutability, custom-role permission selection/save, read-only access, profile summaries, uptime, global search and widths 375, 768, 1024, 1280, 1440 and 1920 pixels. API fixtures are isolated to the tests; no production records were seeded or changed.

The phone test rendered Welcome, phone sign-in, password sign-in, registration, forgot password, reset password and profile in English, Gujarati and Hindi. It also checked text input and a 1.5x profile text scale. Twenty-three app-content captures were written from the physical device's Flutter render surface. Profile identity and verification are explicitly academic fixtures, as requested; no real account authentication was bypassed in the production app.

The native integration screenshot channel was unavailable in this setup. The completed test used the app's own Flutter render surface and Dart driver result channel. These captures represent rendering on the phone, but do not include Android system UI or the native keyboard.

After restoring the normal build, the live app's Welcome-to-sign-in route and real keyboard layout were checked. The verification action stayed visible above the numeric keyboard. A keyboard screenshot containing system autofill suggestions was discarded rather than retained in the project.

Existing non-fatal build warnings remain: Firebase/Kotlin future compatibility, optional WebAssembly compatibility, and administrator bundle size. The normal JavaScript web and Android debug builds passed.

## Screenshots

Updated assets are in `screenshots/refinement/`:

- `phone_welcome_{en,gu,hi}.png`
- `phone_login_{en,gu,hi}.png`
- `phone_login_password_{en,gu,hi}.png`
- `phone_register_{en,gu,hi}.png`
- `phone_forgot-password_{en,gu,hi}.png`
- `phone_reset-password_{en,gu,hi}.png`
- `phone_profile_{en,gu,hi}.png`
- `phone_login_keyboard.png`: app-content fixture capture, without the Android keyboard surface.
- `phone_profile_large_text.png`
- `phone_normal_welcome.png` and `phone_normal_login.png`: whole-screen captures of the restored normal app.
- `admin_login_1440.png`
- `admin_{overview,staff,roles,profile,settings}_{375,1440}.png`

The phone captures are 1240 x 2772 pixels. Administrator captures use 375 x 1000 or 1440 x 1000 viewports. Historical screenshot files were preserved; app screenshots were not replaced with generated mockups. See the screenshot README for provenance and regeneration.

## Phone installation and verification limits

Only Sahyān was opened and operated on the phone. No personal device folders or other applications were browsed. No OTP, registration, password-reset or Google sign-in request was submitted; connected-account end-to-end authentication remains outside these fixture checks.

The initial `flutter drive` invocation used its default cleanup, which uninstalled the test package. This reset the local installation and caused first-run onboarding to reappear. The normal Sahyān build was reinstalled and launched; onboarding was skipped to restore the original Welcome landing screen. Other app-local settings may need restoring. Backend account data was not changed by the fixture flow.

For future phone runs, `scripts/run_phone_ui_checks.ps1 -DeviceId <adb-device-id>` supplies `--keep-app-running`, then restores the normal build using an update installation in a finally block. It contains no uninstall, app-data-clear or other-application commands.

The broader brief's complete remaining-route audit and populated end-to-end journey/payment screenshot matrix are not claimed by this authentication/profile/admin pass. No commits or remote pushes were made.

## Principal changed files

- Mobile screens: `frontend/lib/features/auth/presentation/screens/{welcome,login,register,otp}_screen.dart`, `frontend/lib/features/profile/presentation/screens/profile_screen.dart`.
- Reusable mobile presentation: `sahyan_route_background.dart`, `sahyan_highway_hero.dart`, `sahyan_text_field.dart`, and the three locale ARBs/generated outputs.
- Admin shell: `App.tsx`, `Sidebar.tsx`, `Header.tsx`, `BrandMark.tsx`, `LoginScreen.tsx`, `index.css`.
- Admin views: `OverviewTab.tsx`, `StaffTab.tsx`, `RolesTab.tsx`, `ProfileTab.tsx`, `SettingsTab.tsx`.
- Admin access presentation: `PermissionAccess.tsx`, `accessPresentation.ts`; statistics query adapter in `services/api.ts`.
- Test tooling: `admin-web/tests/refinement.spec.ts`, `playwright.config.ts`, Flutter fixture support, device integration test/driver and the scoped phone-check script.
- Flutter SDK test packages and Playwright were added as development dependencies only. Local browser artifacts are ignored in `.gitignore`.
