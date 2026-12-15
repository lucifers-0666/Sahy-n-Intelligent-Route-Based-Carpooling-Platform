import 'dart:ui' as ui;
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import '../test/support/journey_refinement_fixtures.dart';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
    'Sahyan ride booking journey device checks with isolated academic fixtures',
    (tester) async {
      final captures = <Map<String, dynamic>>[];
      final boundaryKey = GlobalKey();
      for (final locale in ['en', 'gu', 'hi']) {
        for (final screen in [
          'ride',
          'booking',
          'confirmation',
          'journey',
          'driver',
          'completed',
          'receipt',
          'tracking',
          'hub',
        ]) {
          debugPrint('Device UI: mounting $screen in $locale');
          await tester.pumpWidget(
            RepaintBoundary(
              key: boundaryKey,
              child: JourneyFixtureApp(
                key: UniqueKey(),
                screen: screen,
                locale: Locale(locale),
              ),
            ),
          );
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 600));
          expect(tester.takeException(), isNull, reason: '$screen in $locale');
          await tester.runAsync(() async {
            final boundary =
                boundaryKey.currentContext!.findRenderObject()!
                    as RenderRepaintBoundary;
            final image = await boundary.toImage(
              pixelRatio: tester.view.devicePixelRatio,
            );
            final bytes = await image.toByteData(
              format: ui.ImageByteFormat.png,
            );
            captures.add({
              'name': 'phone_${screen}_$locale',
              'pngBase64': base64Encode(bytes!.buffer.asUint8List()),
            });
            image.dispose();
            debugPrint('Device UI: captured $screen in $locale');
          });
        }
      }
      binding.reportData = {'appCaptures': captures};
      await tester.pumpWidget(const SizedBox());
    },
  );
}
