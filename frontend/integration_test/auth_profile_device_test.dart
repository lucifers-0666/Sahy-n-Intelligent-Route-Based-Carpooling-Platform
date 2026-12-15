import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import '../test/support/refinement_fixtures.dart';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
    'Sahyan authentication and profile device UI checks with isolated academic fixtures',
    (tester) async {
      final captures = <Map<String, dynamic>>[];
      final boundaryKey = GlobalKey();
      Future<void> capture(String name) async {
        await tester.runAsync(() async {
          final boundary =
              boundaryKey.currentContext!.findRenderObject()!
                  as RenderRepaintBoundary;
          final image = await boundary.toImage(
            pixelRatio: tester.view.devicePixelRatio,
          );
          final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
          captures.add({
            'screenshotName': name,
            'bytes': bytes!.buffer.asUint8List().toList(),
          });
          image.dispose();
        });
      }

      Future<void> show(Widget child) async {
        await tester.pumpWidget(
          RepaintBoundary(key: boundaryKey, child: child),
        );
        await tester.pumpAndSettle();
      }

      for (final locale in ['en', 'gu', 'hi']) {
        for (final screen in [
          '/welcome',
          '/login',
          '/login?method=password',
          '/register',
          '/forgot-password',
          '/reset-password',
          '/profile',
        ]) {
          await show(
            RefinementFixtureApp(
              key: UniqueKey(),
              screen: screen,
              locale: Locale(locale),
            ),
          );
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: '$screen in $locale');
          final label = screen.substring(1).replaceAll('?method=', '_');
          await capture('phone_${label}_$locale');
        }
      }
      await show(RefinementFixtureApp(key: UniqueKey(), screen: '/login'));
      await tester.pumpAndSettle();
      await tester.tap(find.byType(TextField).first);
      await tester.enterText(find.byType(TextField).first, '9999999999');
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await capture('phone_login_keyboard');
      // Do not submit registration, OTP, password reset, or Google authentication.
      await show(
        RefinementFixtureApp(
          key: UniqueKey(),
          screen: '/profile',
          textScale: 1.5,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Not rated'), findsOneWidget);
      expect(find.text('Academic Test Traveller'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await capture('phone_profile_large_text');
      binding.reportData = {'screenshots': captures};
      await tester.pumpWidget(const SizedBox());
    },
  );
}
