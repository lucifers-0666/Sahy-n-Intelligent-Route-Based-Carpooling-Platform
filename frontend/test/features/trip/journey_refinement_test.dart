import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sahyan/features/bookings/domain/booking_model.dart';
import '../../support/journey_refinement_fixtures.dart';

void main() {
  test('Boarding PIN requires server credential and eligible booking', () {
    expect(journeyBooking(pin: null).securityPin, isEmpty);
    expect(journeyBooking(pin: null).hasBoardingPin, isFalse);
    expect(journeyBooking().hasBoardingPin, isTrue);
    expect(journeyBooking(paid: false).hasBoardingPin, isFalse);
    expect(journeyBooking(locked: true).hasBoardingPin, isFalse);
    expect(
      journeyBooking(status: BookingStatus.cancelled).hasBoardingPin,
      isFalse,
    );
  });
  for (final width in [320.0, 360.0, 393.0, 412.0]) {
    for (final screen in [
      'ride',
      'booking',
      'booking-empty',
      'confirmation',
      'journey',
      'driver',
      'completed',
      'receipt',
      'journey-no-pin',
      'journey-unpaid',
      'tracking',
      'hub',
    ]) {
      testWidgets('$screen fits $width with large text', (tester) async {
        tester.view.physicalSize = Size(width, 900);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(
          JourneyFixtureApp(screen: screen, textScale: 1.5),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
  testWidgets(
    'Tracking map control remains above contact dock on small screen',
    (tester) async {
      tester.view.physicalSize = const Size(320, 568);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
        const JourneyFixtureApp(screen: 'tracking', textScale: 1.5),
      );
      await tester.pump();
      final control = tester.getRect(
        find.byTooltip('3D Driving View (45° Tilt)'),
      );
      final pickup = tester.getRect(find.text('Ahmedabad').last);
      expect(control.bottom, lessThan(pickup.top));
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    },
  );
  testWidgets('Server failure never boards passenger', (tester) async {
    tester.view.physicalSize = const Size(412, 1200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(const JourneyFixtureApp(screen: 'driver'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    await tester.ensureVisible(find.byType(TextField));
    await tester.enterText(find.byType(TextField), '7316');
    await tester.tap(find.text('Verify'));
    await tester.pump();
    expect(find.text('Boarded'), findsNothing);
    expect(
      find.text(
        'Boarding could not be confirmed. Check your connection and retry.',
      ),
      findsOneWidget,
    );
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('Failed refresh retains booking and exposes retry', (
    tester,
  ) async {
    await tester.pumpWidget(
      JourneyFixtureApp(
        screen: 'booking',
        repository: JourneyFixtureRepository(failRefresh: true),
      ),
    );
    await tester.pump();
    expect(
      find.text('Showing saved details. Refresh to check the latest status.'),
      findsOneWidget,
    );
    expect(find.text('Academic Test Driver'), findsWidgets);
  });
}

