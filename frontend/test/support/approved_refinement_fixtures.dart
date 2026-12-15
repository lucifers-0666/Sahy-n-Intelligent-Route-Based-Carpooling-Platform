import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/core/localization/app_locale_provider.dart';
import 'package:sahyan/core/network/api_client.dart';
import 'package:sahyan/core/storage/secure_storage_service.dart';
import 'package:sahyan/core/services/biometric_service.dart';
import 'package:sahyan/core/services/device_actions.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import 'package:sahyan/features/auth/presentation/screens/auth_screen.dart';
import 'package:sahyan/features/bookings/presentation/bookings_provider.dart';
import 'package:sahyan/features/bookings/presentation/screens/booking_request_screen.dart';
import 'package:sahyan/features/bookings/presentation/screens/cancel_booking_screen.dart';
import 'package:sahyan/features/messaging/presentation/screens/messages_screen.dart';
import 'package:sahyan/features/messaging/presentation/screens/chat_detail_screen.dart';
import 'package:sahyan/features/payments/presentation/screens/payment_checkout_screen.dart';
import 'package:sahyan/features/payments/presentation/screens/payment_methods_screen.dart';
import 'package:sahyan/features/payments/presentation/screens/payout_account_screen.dart';
import 'package:sahyan/features/payments/presentation/screens/driver_payout_screen.dart';
import 'package:sahyan/features/payments/presentation/screens/transaction_history_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/profile_safety_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/privacy_permissions_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/saved_places_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/driver_onboarding_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/edit_profile_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/personal_details_screen.dart';
import 'package:sahyan/features/profile/presentation/screens/emergency_contacts_screen.dart';
import 'package:sahyan/features/rides/presentation/rides_provider.dart';
import 'package:sahyan/features/rides/presentation/screens/offer_ride_screen.dart';
import 'package:sahyan/features/rides/presentation/screens/ride_published_screen.dart';
import 'package:sahyan/features/settings/presentation/screens/settings_screen.dart';
import 'package:sahyan/features/settings/presentation/screens/help_support_screen.dart';
import 'package:sahyan/features/settings/presentation/screens/support_tickets_screen.dart';
import 'package:sahyan/features/settings/presentation/screens/ticket_detail_screen.dart';
import 'package:sahyan/features/trip/presentation/screens/safety_center_screen.dart';
import 'package:sahyan/features/trip/presentation/widgets/sos_action_bottom_sheet.dart';
import 'package:sahyan/features/vehicles/presentation/screens/my_vehicles_screen.dart';
import 'package:sahyan/features/vehicles/presentation/screens/add_vehicle_screen.dart';
import 'package:sahyan/features/vehicles/presentation/screens/edit_vehicle_screen.dart';
import 'package:sahyan/shared/models/user_model.dart';
import 'package:sahyan/l10n/generated/app_localizations.dart';
import 'refinement_fixtures.dart';
import 'journey_refinement_fixtures.dart';

// All services below are in-memory test doubles. No network, OS action, picker,
// account mutation, GPS request, or persistent phone storage is used.
class ApprovedFixtureApi extends ApiClient {
  bool fail = false;
  bool failSend = false;
  bool emptyMessages = false;
  num orderAmount = 104;
  final calls = <String>[];
  final writes = <Map<String, dynamic>>[];
  final places = <Map<String, dynamic>>[
    {
      'id': 'academic-place',
      'label': 'College',
      'address': 'Academic campus, Ahmedabad',
      'landmark': 'Test gate',
    },
  ];
  final methods = <Map<String, dynamic>>[
    {
      'id': 'academic-upi',
      'title': 'UPI address',
      'handle': 'academic@examplebank',
      'isDefault': true,
    },
  ];
  UserPreferences preferences = const UserPreferences();
  Map<String, dynamic> get conversation => {
    'id': 'academic-booking',
    'bookingId': 'academic-booking',
    'participantName': 'Academic Test Driver',
    'participantRole': 'Driver',
    'routeSummary': 'Ahmedabad to Rajkot',
    'lastMessage': 'Meet at the academic pickup gate.',
    'lastMessageTime': '2026-12-13T10:00:00.000Z',
    'unreadCount': 1,
    'phone': '+919999999998',
  };
  Map<String, dynamic> get ticket => {
    '_id': 'academic-ticket',
    'ticketNumber': 'ACADEMIC-001',
    'subject': 'Academic pickup question',
    'description': 'Controlled support fixture for layout checks.',
    'category': 'ride_issue',
    'priority': 'medium',
    'status': 'open',
    'createdAt': '2026-12-13T10:00:00.000Z',
    'updatedAt': '2026-12-13T10:00:00.000Z',
    'messages': [
      {
        '_id': 'academic-reply',
        'sender': 'admin',
        'senderName': 'Academic Support',
        'message': 'Please confirm the pickup gate.',
        'createdAt': '2026-12-13T10:00:00.000Z',
      },
    ],
  };
  @override
  Future<dynamic> get(String endpoint) async {
    calls.add('GET $endpoint');
    if (fail) throw ApiException('Controlled offline fixture');
    if (endpoint.startsWith('/payments/quote/')) {
      return {
        'success': true,
        'paymentMode': 'sandbox',
        'breakdown': {
          'baseFare': 100,
          'platformFee': 4,
          'tollSplit': 0,
          'total': 104,
          'isEstimatedToll': false,
        },
      };
    }
    if (endpoint == '/users/travel-settings') {
      return {
        'success': true,
        'data': {'savedPlaces': places, 'paymentMethods': methods},
      };
    }
    if (endpoint == '/users/profile') {
      return {
        'success': true,
        'data': academicUser.copyWith(preferences: preferences).toJson(),
      };
    }
    if (endpoint == '/users/export-data') {
      return {
        'success': true,
        'data': {'name': academicUser.name, 'example': true},
      };
    }
    if (endpoint == '/users/emergency-contacts') {
      return {
        'success': true,
        'data': [
          {
            'id': 'academic-contact',
            'name': 'Academic Test Contact',
            'phone': '+919999999997',
            'relationship': 'Family',
          },
        ],
      };
    }
    if (endpoint == '/messages') {
      return {
        'success': true,
          'data': emptyMessages ? [] : [conversation],
      };
    }
    if (endpoint.startsWith('/messages/')) {
      return {
        'success': true,
        'data': [
          {
            'id': 'academic-message',
            'conversationId': 'academic-booking',
            'senderId': 'academic-driver',
            'text': 'Meet at the academic pickup gate.',
            'createdAt': '2026-12-13T10:00:00.000Z',
            'status': 'delivered',
          },
        ],
      };
    }
    if (endpoint.startsWith('/payments/my-transactions')) {
      return {
        'success': true,
        'data': [
          {
            '_id': 'academic-transaction',
            'bookingId': {
              '_id': 'academic-booking',
              'pickup': {'name': 'Ahmedabad'},
              'drop': {'name': 'Rajkot'},
            },
            'amount': 104,
            'platformFee': 4,
            'paymentMethod': 'sandbox',
            'isSandbox': true,
            'status': 'escrow_held',
            'createdAt': '2026-12-13T10:00:00.000Z',
          },
        ],
        'metrics': {'totalAmount': 104, 'escrowHeld': 104},
        'pagination': {'total': 1, 'page': 1, 'totalPages': 1},
      };
    }
    if (endpoint.startsWith('/tickets/my')) {
      return {
        'success': true,
        'data': [ticket],
        'pagination': {'total': 1},
      };
    }
    if (endpoint.startsWith('/tickets/')) {
      return {'success': true, 'data': ticket};
    }
    if (endpoint.startsWith('/vehicles')) {
      return {
        'success': true,
        'data': [journeyRide.vehicle.toJson()],
      };
    }
    if (endpoint == '/users/driver-status') {
      return {
        'success': true,
        'data': {'onboardingStatus': 'not_started'},
      };
    }
    if (endpoint.startsWith('/bookings/my') ||
        endpoint.startsWith('/bookings/driver')) {
      return {
        'success': true,
        'data': [journeyBooking().toJson()],
      };
    }
    if (endpoint.startsWith('/bookings/')) {
      return {'success': true, 'data': journeyBooking().toJson()};
    }
    throw UnsupportedError('No fixture for $endpoint');
  }

  @override
  Future<dynamic> put(String endpoint, {Map<String, dynamic>? body}) async {
    calls.add('PUT $endpoint');
    if (fail) throw ApiException('Controlled offline fixture');
    writes.add({...?body});
    if (endpoint == '/users/travel-settings') {
      final target = body!['section'] == 'savedPlaces' ? places : methods;
      final next = (body['items'] as List)
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      target
        ..clear()
        ..addAll(next);
      return {'success': true, 'data': target};
    }
    if (endpoint == '/users/preferences') {
      preferences = UserPreferences.fromJson({
        ...preferences.toJson(),
        ...?body,
      });
      return {'success': true, 'data': preferences.toJson()};
    }
    throw UnsupportedError('Fixture write disabled for $endpoint');
  }

  @override
  Future<dynamic> post(String endpoint, {Map<String, dynamic>? body}) async {
    calls.add('POST $endpoint');
    if (fail || (failSend && endpoint == '/messages')) {
      throw ApiException('Controlled offline fixture');
    }
    writes.add({...?body});
    if (endpoint == '/payments/order') return {'success': true, 'transaction': {'id': 'academic-order', 'isSandbox': true, 'amount': orderAmount}};
    if (endpoint == '/payments/verify') return {'success': true};
    if (endpoint == '/messages') {
      return {
        'success': true,
        'data': {
          'id': 'academic-saved-message',
          'conversationId': 'academic-booking',
          'senderId': academicUser.id,
          'text': body!['text'],
          'timestamp': DateTime.now().toIso8601String(),
          'status': 'sent',
        },
      };
    }
    if (endpoint == '/tickets') return {'success': true, 'data': ticket};
    if (endpoint == '/users/safety/sos') {
      return {
        'success': true,
        'incident': {'incidentId': 'academic-report'},
      };
    }
    throw UnsupportedError('Fixture operation disabled for $endpoint');
  }
}

class MemoryFixtureStorage implements SecureStorageService {
  UserModel? user = academicUser;
  @override
  Future<void> saveToken(String token) async {}
  @override
  Future<String?> getToken() async => 'academic-ui-fixture-token';
  @override
  Future<void> deleteToken() async {}
  @override
  Future<void> saveUser(UserModel user) async {
    this.user = user;
  }

  @override
  Future<UserModel?> getUser() async => user;
  @override
  Future<void> deleteUser() async {
    user = null;
  }

  @override
  Future<void> clearSession() async {
    user = null;
  }

  @override
  Future<void> setCompletedOnboarding(bool completed) async {}
  @override
  Future<bool> hasCompletedOnboarding() async => true;
}

class MemoryFixtureAuth extends FixtureAuthNotifier {
  MemoryFixtureAuth(UserModel user) : super(true) {
    updateUser(user);
  }
  @override
  void updateUser(UserModel user) {
    state = AuthState(
      status: AuthStatus.authenticated,
      user: user,
      token: 'academic-ui-fixture-token',
    );
  }
}

class MemoryFixtureBiometrics implements BiometricService {
  @override
  Future<bool> canAuthenticate() async => false;
  @override
  Future<bool> hasBiometricOptIn() async => false;
  @override
  Future<void> setBiometricOptIn(bool enabled) async {}
  @override
  Future<void> setAppLockMode(String mode) async {}
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnsupportedError('Native biometrics disabled in fixture');
}

class MemoryFixtureActions extends DeviceActions {
  final actions = <String>[];
  @override
  Future<bool> dial(String phone) async {
    actions.add('dial:$phone');
    return true;
  }

  @override
  Future<bool> share(String text) async {
    actions.add('share');
    return true;
  }

  @override
  Future<bool> email(String email) async {
    actions.add('email');
    return true;
  }
}

class ApprovedFixtureApp extends StatefulWidget {
  final String screen;
  final Locale locale;
  final double textScale;
  final ApprovedFixtureApi? api;
  const ApprovedFixtureApp({
    super.key,
    required this.screen,
    this.locale = const Locale('en'),
    this.textScale = 1,
    this.api,
  });
  @override
  State<ApprovedFixtureApp> createState() => _ApprovedFixtureAppState();
}

class _ApprovedFixtureAppState extends State<ApprovedFixtureApp> {
  late final api = widget.api ?? ApprovedFixtureApi();
  late final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, _) => _page(widget.screen)),
      GoRoute(
        path: '/support-tickets',
        builder: (_, _) => const SupportTicketsScreen(),
      ),
      GoRoute(
        path: '/support-tickets/:id',
        builder: (_, state) =>
            TicketDetailScreen(ticketId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/messages/:id',
        builder: (_, state) =>
            ChatDetailScreen(conversationId: state.pathParameters['id']),
      ),
    ],
  );
  @override
  void dispose() {
    router.dispose();
    super.dispose();
  }

  Widget _page(String screen) => switch (screen) {
    'checkout' => PaymentCheckoutScreen(
      booking: journeyBooking(paid: false, pin: null),
    ),
    'messages' => const MessagesScreen(),
    'chat' => const ChatDetailScreen(conversationId: 'academic-booking'),
    'safety' => SafetyCenterScreen(booking: journeyBooking()),
    'sos' => Scaffold(body: SosActionBottomSheet(booking: journeyBooking())),
    'profile-safety' => const ProfileSafetyScreen(),
    'privacy' => const PrivacyPermissionsScreen(),
    'settings' => const SettingsScreen(),
    'places' => const SavedPlacesScreen(),
    'methods' => const PaymentMethodsScreen(),
    'payout-account' => const PayoutAccountScreen(),
    'driver-contributions' => const DriverPayoutScreen(),
    'history' => const TransactionHistoryScreen(),
    'onboarding' => const DriverOnboardingScreen(),
    'offer' => const OfferRideScreen(),
    'vehicles' => const MyVehiclesScreen(),
    'vehicle-add' => const AddVehicleScreen(),
    'vehicle-edit' => EditVehicleScreen(vehicle: journeyRide.vehicle),
    'help' => const HelpSupportScreen(),
    'tickets' => const SupportTicketsScreen(),
    'ticket-detail' => const TicketDetailScreen(ticketId: 'academic-ticket'),
    'personal' => const PersonalDetailsScreen(),
    'emergency-contacts' => const EmergencyContactsScreen(),
    'profile-edit' => const EditProfileScreen(),
    'request-empty' => const BookingRequestScreen(),
    'cancel-empty' => const CancelBookingScreen(),
    'published-empty' => const RidePublishedScreen(),
    'legacy-auth' => const AuthScreen(),
    _ => const Scaffold(body: Text('Unknown fixture screen')),
  };
  @override
  Widget build(BuildContext context) => ProviderScope(
    overrides: [
      authProvider.overrideWith(
        (ref) => MemoryFixtureAuth(
          academicUser.copyWith(
            driverOnboardingStatus: widget.screen == 'onboarding'
                ? 'not_started'
                : 'approved',
          ),
        ),
      ),
      apiClientProvider.overrideWithValue(api),
      secureStorageServiceProvider.overrideWithValue(MemoryFixtureStorage()),
      biometricServiceProvider.overrideWithValue(MemoryFixtureBiometrics()),
      deviceActionsProvider.overrideWithValue(MemoryFixtureActions()),
      permissionSummaryProvider.overrideWith(
        (ref) async => {
          'location': 'Not granted',
          'biometrics': 'Not available on this device',
        },
      ),
      appLocaleProvider.overrideWith((ref) => AppLocaleNotifier(null)),
      selectedBookingProvider.overrideWith(
        (ref) => widget.screen.endsWith('-empty') ? null : journeyBooking(),
      ),
      offerRideProvider.overrideWith(
        (ref) => OfferRideNotifier(ref)
          ..state = OfferRideState(
            selectedVehicle: journeyRide.vehicle,
            origin: fixtureOrigin,
            destination: fixtureDestination,
          ),
      ),
    ],
    child: MaterialApp.router(
      debugShowCheckedModeBanner: false,
      routerConfig: router,
      theme: AppTheme.light(widget.locale),
      locale: widget.locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(
          context,
        ).copyWith(textScaler: TextScaler.linear(widget.textScale)),
        child: child!,
      ),
    ),
  );
}
