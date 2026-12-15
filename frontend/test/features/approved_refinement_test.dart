import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';
import 'package:sahyan/core/services/device_actions.dart';
import 'package:sahyan/features/messaging/data/messaging_repository.dart';
import 'package:sahyan/features/messaging/presentation/providers/messaging_provider.dart';
import 'package:sahyan/features/profile/data/travel_settings_repository.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sahyan/features/bookings/presentation/bookings_provider.dart';
import 'package:sahyan/features/payments/presentation/screens/payment_checkout_screen.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import '../support/approved_refinement_fixtures.dart';

class DecimalQuoteApi extends ApprovedFixtureApi {
  @override
  Future<dynamic> get(String endpoint) async => endpoint.startsWith('/payments/quote/')
      ? {'success': true, 'breakdown': {'baseFare': 0.1, 'platformFee': 0.2, 'tollSplit': 0, 'total': 0.3}}
      : super.get(endpoint);
}

const approvedScreens = [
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
  'request-empty',
  'cancel-empty',
  'published-empty',
  'legacy-auth',
];

void main() {
  test('decimal server quote uses integer paise when checking totals', () async {
    final container = ProviderContainer(overrides: [apiClientProvider.overrideWithValue(DecimalQuoteApi())]);
    addTearDown(container.dispose);
    final quote = await container.read(checkoutQuoteProvider('academic-booking').future);
    expect(quote['total'], 0.3);
  });
  testWidgets('payment acknowledgement refreshes booking before showing success', (tester) async {
    final api = ApprovedFixtureApi();
    await tester.pumpWidget(ApprovedFixtureApp(screen: 'checkout', api: api));
    await tester.pumpAndSettle();
    final button = find.textContaining('(₹104)');
    await tester.scrollUntilVisible(button, 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(api.calls, contains('POST /payments/verify'));
    expect(find.textContaining('Sandbox payment recorded: ₹104'), findsOneWidget);
    final scope = ProviderScope.containerOf(tester.element(find.byType(PaymentCheckoutScreen)));
    expect(scope.read(selectedBookingProvider)!.isPaid, isTrue);
    await tester.pumpWidget(const SizedBox());
  });
  test('empty server results clear stale conversations', () async {
    final api = ApprovedFixtureApi();
    final notifier = MessagingNotifier(repository: MessagingRepositoryImpl(apiClient: api));
    addTearDown(notifier.dispose);
    await notifier.fetchConversations();
    expect(notifier.state.conversations, hasLength(1));
    api.emptyMessages = true;
    await notifier.fetchConversations();
    expect(notifier.state.conversations, isEmpty);
  });
  test('saved places persist after acknowledgement and survive failed replacement', () async {
    final api = ApprovedFixtureApi();
    final repository = TravelSettingsRepository(api);
    final original = await repository.load();
    final existing = List<Map<String, dynamic>>.from(original['savedPlaces']);
    await repository.save('savedPlaces', [...existing, {'id': 'new-place', 'label': 'Test stop', 'address': 'Controlled address'}]);
    expect((await repository.load())['savedPlaces'], hasLength(2));
    api.fail = true;
    await expectLater(repository.save('savedPlaces', []), throwsA(anything));
    api.fail = false;
    expect((await repository.load())['savedPlaces'], hasLength(2));
  });
  test('native actions use the app channel and invalid numbers are rejected', () async {
    final binding = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    final calls = <MethodCall>[];
    binding.setMockMethodCallHandler(DeviceActions.channel, (call) async { calls.add(call); return true; });
    addTearDown(() => binding.setMockMethodCallHandler(DeviceActions.channel, null));
    final actions = DeviceActions();
    expect(await actions.dial('invalid'), isFalse);
    expect(await actions.dial('112'), isTrue);
    expect(calls.single.method, 'dial');
    expect(calls.single.arguments, {'phone': '112'});
  });
  testWidgets('changed order amount stops before payment verification', (tester) async {
    final api = ApprovedFixtureApi()..orderAmount = 110;
    await tester.pumpWidget(ApprovedFixtureApp(screen: 'checkout', api: api));
    await tester.pumpAndSettle();
    final button = find.textContaining('(₹104)');
    await tester.scrollUntilVisible(button, 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(api.calls, contains('POST /payments/order'));
    expect(api.calls, isNot(contains('POST /payments/verify')));
    expect(find.textContaining('The amount changed'), findsOneWidget);
  });
  testWidgets('successful chat clears draft only after a server acknowledgement', (tester) async {
    final api = ApprovedFixtureApi();
    await tester.pumpWidget(ApprovedFixtureApp(screen: 'chat', api: api));
    await tester.pumpAndSettle();
    final input = find.byType(TextField).last;
    await tester.enterText(input, 'Controlled acknowledged message');
    await tester.tap(find.byIcon(Icons.send_rounded));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(input).controller!.text, isEmpty);
    expect(api.writes.single['text'], 'Controlled acknowledged message');
    expect(find.text('Controlled acknowledged message'), findsOneWidget);
  });
  for (final width in [320.0, 393.0]) {
    for (final screen in approvedScreens) {
      testWidgets('$screen fits width $width with enlarged text', (
        tester,
      ) async {
        tester.view.physicalSize = Size(width, 800);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(
          ApprovedFixtureApp(screen: screen, textScale: 1.5),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
  testWidgets(
    'checkout shows authoritative quote and does not write on opening',
    (tester) async {
      final api = ApprovedFixtureApi();
      await tester.pumpWidget(ApprovedFixtureApp(screen: 'checkout', api: api));
      await tester.pumpAndSettle();
      expect(find.text('₹104'), findsOneWidget);
      expect(find.text('₹4'), findsOneWidget);
      expect(find.text('₹0'), findsOneWidget);
      expect(api.writes, isEmpty);
    },
  );
  testWidgets('failed checkout does not invent a price', (tester) async {
    await tester.pumpWidget(
      ApprovedFixtureApp(
        screen: 'checkout',
        api: ApprovedFixtureApi()..fail = true,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('Checkout could not be loaded'), findsOneWidget);
    expect(find.text('₹104'), findsNothing);
  });
  testWidgets('failed send keeps the draft and never claims delivery', (
    tester,
  ) async {
    final api = ApprovedFixtureApi()..failSend = true;
    await tester.pumpWidget(ApprovedFixtureApp(screen: 'chat', api: api));
    await tester.pumpAndSettle();
    final input = find.byType(TextField).last;
    await tester.enterText(input, 'Controlled unsent draft');
    await tester.tap(find.byIcon(Icons.send_rounded));
    await tester.pumpAndSettle();
    expect(
      tester.widget<TextField>(input).controller!.text,
      'Controlled unsent draft',
    );
    expect(api.writes, isEmpty);
  });
}
