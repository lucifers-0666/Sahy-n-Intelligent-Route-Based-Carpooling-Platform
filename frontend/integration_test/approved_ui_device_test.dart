import 'dart:convert';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import '../test/support/approved_refinement_fixtures.dart';

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Approved UI checks use isolated memory fixtures only', (
    tester,
  ) async {
    final captures = <Map<String, dynamic>>[];
    for (final screen in [
      'checkout',
      'messages',
      'chat',
      'safety',
      'sos',
      'profile-safety',
      'privacy',
      'settings',
      'places',
      'methods',
      'payout-account',
      'driver-contributions',
      'history',
      'onboarding',
      'offer',
      'vehicles',
      'vehicle-add',
      'vehicle-edit',
      'help',
      'tickets',
      'ticket-detail',
      'personal',
      'emergency-contacts',
      'profile-edit',
    ]) {
      debugPrint('Approved device UI: $screen');
      final key = GlobalKey();
      await tester.pumpWidget(
        RepaintBoundary(
          key: key,
          child: ApprovedFixtureApp(key: UniqueKey(), screen: screen),
        ),
      );
      await tester.pump();
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      expect(tester.takeException(), isNull, reason: screen);
      await tester.runAsync(() async {
        final boundary =
            key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
        final image = await boundary.toImage(
          pixelRatio: tester.view.devicePixelRatio,
        );
        final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
        captures.add({
          'name': 'phone_approved_${screen.replaceAll('-', '_')}_en',
          'pngBase64': base64Encode(bytes!.buffer.asUint8List()),
        });
        image.dispose();
      });
      await tester.pumpWidget(const SizedBox());
      await tester.pump();
    }
    binding.reportData = {'appCaptures': captures};
    await tester.pumpWidget(const SizedBox());
  });
}
