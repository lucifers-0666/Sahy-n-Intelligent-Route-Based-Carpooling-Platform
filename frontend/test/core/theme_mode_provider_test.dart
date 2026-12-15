import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/core/localization/app_locale_provider.dart';
import 'package:sahyan/core/theme/app_theme_mode_provider.dart';
import 'package:sahyan/core/widgets/sahyan_match_score_badge.dart';
import 'package:sahyan/features/auth/presentation/screens/onboarding_screen.dart';
import 'package:sahyan/features/settings/presentation/screens/appearance_settings_screen.dart';
import 'package:sahyan/l10n/generated/app_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';

Widget _buildTestMaterialApp({
  required SharedPreferences prefs,
  required Widget child,
  Brightness platformBrightness = Brightness.light,
}) {
  return ProviderScope(
    overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
    child: Consumer(
      builder: (context, ref, _) {
        final themeMode = ref.watch(appThemeModeProvider);
        return MediaQuery(
          data: MediaQueryData(platformBrightness: platformBrightness),
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: themeMode,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: child,
          ),
        );
      },
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('AppThemeModeNotifier persistence & defaults', () {
    test('defaults to ThemeMode.system on first launch', () async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();

      final container = ProviderContainer(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
      );
      addTearDown(container.dispose);

      expect(container.read(appThemeModeProvider), ThemeMode.system);
    });

    test('persists preference across container restart and survives other key clears', () async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();

      final container1 = ProviderContainer(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
      );
      await container1
          .read(appThemeModeProvider.notifier)
          .setThemeMode(ThemeMode.dark);
      expect(prefs.getString(AppThemeModeNotifier.storageKey), 'dark');
      container1.dispose();

      // Simulate logout clearing auth tokens without touching theme preference
      await prefs.remove('auth_token');
      await prefs.remove('user_id');

      // Simulate fresh app restart reading same SharedPreferences
      final container2 = ProviderContainer(
        overrides: [sharedPreferencesProvider.overrideWithValue(prefs)],
      );
      addTearDown(container2.dispose);
      expect(container2.read(appThemeModeProvider), ThemeMode.dark);
    });
  });

  group('All 6 Device Brightness x App ThemeMode combinations', () {
    final cases = <({Brightness device, ThemeMode app, Brightness expected})>[
      (device: Brightness.light, app: ThemeMode.light, expected: Brightness.light),
      (device: Brightness.dark, app: ThemeMode.light, expected: Brightness.light),
      (device: Brightness.light, app: ThemeMode.dark, expected: Brightness.dark),
      (device: Brightness.dark, app: ThemeMode.dark, expected: Brightness.dark),
      (device: Brightness.light, app: ThemeMode.system, expected: Brightness.light),
      (device: Brightness.dark, app: ThemeMode.system, expected: Brightness.dark),
    ];

    for (final c in cases) {
      testWidgets(
        'Device ${c.device.name} + App ${c.app.name} resolves to ${c.expected.name}',
        (tester) async {
          SharedPreferences.setMockInitialValues({
            AppThemeModeNotifier.storageKey: c.app.name,
          });
          final prefs = await SharedPreferences.getInstance();

          Brightness? observedBrightness;
          await tester.pumpWidget(
            _buildTestMaterialApp(
              prefs: prefs,
              platformBrightness: c.device,
              child: Builder(
                builder: (context) {
                  observedBrightness = Theme.of(context).brightness;
                  return const Scaffold(body: SizedBox.shrink());
                },
              ),
            ),
          );
          await tester.pumpAndSettle();

          expect(observedBrightness, c.expected);
        },
      );
    }

    testWidgets(
      'runtime device theme change affects System mode only, not explicit Light/Dark',
      (tester) async {
        SharedPreferences.setMockInitialValues({
          AppThemeModeNotifier.storageKey: 'light',
        });
        final prefs = await SharedPreferences.getInstance();
        Brightness? observed;

        // Device starts light, app is Light -> Light
        await tester.pumpWidget(
          _buildTestMaterialApp(
            prefs: prefs,
            platformBrightness: Brightness.light,
            child: Builder(
              builder: (context) {
                observed = Theme.of(context).brightness;
                return const Scaffold(body: SizedBox.shrink());
              },
            ),
          ),
        );
        expect(observed, Brightness.light);

        // Device switches to Dark while app is Light -> stays Light
        await tester.pumpWidget(
          _buildTestMaterialApp(
            prefs: prefs,
            platformBrightness: Brightness.dark,
            child: Builder(
              builder: (context) {
                observed = Theme.of(context).brightness;
                return const Scaffold(body: SizedBox.shrink());
              },
            ),
          ),
        );
        expect(observed, Brightness.light);

        // Switch app to System -> immediately follows device Dark
        final element = tester.element(find.byType(Scaffold));
        final container = ProviderScope.containerOf(element);
        await container
            .read(appThemeModeProvider.notifier)
            .setThemeMode(ThemeMode.system);
        await tester.pumpAndSettle();
        expect(observed, Brightness.dark);
      },
    );
  });

  group('AppearanceSettingsScreen & OnboardingScreen in Light and Dark', () {
    testWidgets('AppearanceSettingsScreen toggles Light, Dark, and System', (tester) async {
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();

      await tester.pumpWidget(
        _buildTestMaterialApp(
          prefs: prefs,
          child: const AppearanceSettingsScreen(),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Appearance'), findsOneWidget);
      expect(find.text('Light'), findsOneWidget);
      expect(find.text('Dark'), findsOneWidget);
      expect(find.text('System default'), findsAtLeastNWidgets(1));

      await tester.tap(find.text('Dark'));
      await tester.pumpAndSettle();
      expect(prefs.getString(AppThemeModeNotifier.storageKey), 'dark');
    });

    testWidgets('OnboardingScreen renders cleanly in Dark mode at 360px width', (tester) async {
      tester.view.physicalSize = const Size(360, 780);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      SharedPreferences.setMockInitialValues({
        AppThemeModeNotifier.storageKey: 'dark',
      });
      final prefs = await SharedPreferences.getInstance();

      await tester.pumpWidget(
        _buildTestMaterialApp(
          prefs: prefs,
          platformBrightness: Brightness.dark,
          child: const OnboardingScreen(),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Good company. Better journeys.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('Match score time difference formatting', () {
    test('formats minutes >= 60 cleanly as hours and minutes', () {
      expect(SahyanMatchScoreBreakdownCard.formatTimeDifference(25), '25 min');
      expect(SahyanMatchScoreBreakdownCard.formatTimeDifference(60), '1h');
      expect(SahyanMatchScoreBreakdownCard.formatTimeDifference(836), '13h 56m');
      expect(SahyanMatchScoreBreakdownCard.formatTimeDifference(-95), '1h 35m');
    });
  });
}
