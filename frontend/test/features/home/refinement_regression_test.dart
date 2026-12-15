import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/core/network/api_client.dart';
import 'package:sahyan/core/storage/secure_storage_service.dart';
import 'package:sahyan/core/widgets/rating_display.dart';
import 'package:sahyan/core/widgets/sahyan_bottom_navigation.dart';
import 'package:sahyan/features/auth/data/auth_repository.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import 'package:sahyan/features/bookings/data/bookings_repository.dart';
import 'package:sahyan/features/bookings/presentation/bookings_provider.dart';
import 'package:sahyan/features/home/presentation/screens/home_screen.dart';
import 'package:sahyan/features/notifications/presentation/providers/notifications_provider.dart';
import 'package:sahyan/features/notifications/data/notifications_repository.dart';
import 'package:sahyan/features/notifications/domain/notification_model.dart';
import 'package:sahyan/features/profile/presentation/screens/reviews_ratings_screen.dart';
import 'package:sahyan/features/rides/presentation/rides_provider.dart';
import 'package:sahyan/features/rides/presentation/screens/search_results_screen.dart';
import 'package:sahyan/features/trip/data/review_repository.dart';
import 'package:sahyan/shared/models/location_model.dart';
import 'package:sahyan/shared/models/ride_model.dart';
import 'package:sahyan/shared/models/user_model.dart';
import 'package:sahyan/l10n/generated/app_localizations.dart';

const fixtureUser = UserModel(
  id: 'academic-test-user',
  name: 'Test Traveller',
  phone: '',
  email: 'traveller@example.test',
  city: 'Ahmedabad',
  verificationStatus: UserVerificationStatus.pending,
  rating: 0,
  totalRides: 0,
);

class _Repo implements AuthRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Storage implements SecureStorageService {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _BookingRepo implements BookingsRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Auth extends AuthNotifier {
  _Auth()
    : super(
        repository: _Repo(),
        storageService: _Storage(),
        apiClient: ApiClient(),
      );
  @override
  Future<void> checkAuthStatus() async {
    state = const AuthState(
      status: AuthStatus.authenticated,
      user: fixtureUser,
    );
  }
}

class _MyRides extends MyRidesNotifier {
  @override
  Future<List<RideModel>> build() async => [];
}

class _Reviews implements ReviewRepository {
  int requests = 0;
  @override
  Future<Map<String, dynamic>> getUserReviews(String userId) async {
    if (requests++ == 0) throw Exception('offline');
    return {
      'data': {
        'reviews': [],
        'stats': {'average': 0, 'count': 0},
      },
    };
  }

  @override
  Future<Map<String, dynamic>> submitReview({
    required String bookingId,
    required int rating,
    required List<String> tags,
    String? comment,
  }) async => throw Exception('offline');
}

class _OfflineApi extends ApiClient {
  @override
  Future<dynamic> get(String endpoint) async => throw Exception('offline');
  @override
  Future<dynamic> post(String endpoint, {Map<String, dynamic>? body}) async =>
      throw Exception('offline');
}

class _EmptyNotifications implements NotificationsRepository {
  @override
  Future<List<NotificationItem>> getNotifications({String? category}) async =>
      [];
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  setUpAll(() async {
    for (final entry in {
      'Plus Jakarta Sans': 'assets/fonts/PlusJakartaSans-VariableFont_wght.ttf',
      'PlusJakartaSans': 'assets/fonts/PlusJakartaSans-VariableFont_wght.ttf',
      'Noto Sans Gujarati': 'assets/fonts/NotoSansGujarati-Regular.ttf',
      'Noto Sans Devanagari': 'assets/fonts/NotoSansDevanagari-Regular.ttf',
      'MaterialIcons': 'fonts/MaterialIcons-Regular.otf',
    }.entries) {
      final loader = FontLoader(entry.key)
        ..addFont(rootBundle.load(entry.value));
      await loader.load();
    }
  });
  test(
    'Renaming a search endpoint clears stale coordinates and retains filters',
    () {
      final origin = LocationModel.fromCoordinates(
        name: 'Ahmedabad',
        latitude: 23.0225,
        longitude: 72.5714,
      );
      final query = RideSearchQuery(
        origin: 'Ahmedabad',
        destination: 'Rajkot',
        originLocation: origin,
        date: DateTime(2026, 12, 13),
        seats: 3,
        maxPickupDistanceKm: 50,
      );
      final changed = query.copyWith(origin: 'Surat');
      expect(changed.originLocation, isNull);
      expect(changed.seats, 3);
      expect(changed.maxPickupDistanceKm, 50);
      expect(query.copyWith(seats: 2).originLocation, origin);
    },
  );

  test('Missing user and driver ratings remain unrated', () {
    final user = UserModel.fromJson({'_id': 'new', 'name': 'New user'});
    expect(user.rating, 0);
    final ride = RideModel.fromJson({
      '_id': 'ride',
      'driver': {
        'name': 'New driver',
        'rating': {'average': 4.9, 'count': 0},
      },
    });
    expect(ride.driverRating, 0);
  });

  test(
    'Review repository propagates failures instead of inventing success or statistics',
    () async {
      final repo = ReviewRepositoryImpl(apiClient: _OfflineApi());
      await expectLater(repo.getUserReviews('user'), throwsException);
      await expectLater(
        repo.submitReview(bookingId: 'booking', rating: 5, tags: []),
        throwsException,
      );
    },
  );

  test(
    'Notifications start empty, clear stale records, and never fabricate network results',
    () async {
      final notifier = NotificationsNotifier();
      expect(notifier.state.items, isEmpty);
      notifier.dispose();
      final cached = NotificationItem(
        id: 'real-record',
        title: 'Actual notification',
        message: 'Test fixture',
        category: 'booking',
        timestamp: DateTime(2026),
      );
      final refreshed = NotificationsNotifier(
        repository: _EmptyNotifications(),
        initialItems: [cached],
      );
      await refreshed.fetchNotifications();
      expect(refreshed.state.items, isEmpty);
      refreshed.dispose();
      await expectLater(
        NotificationsRepositoryImpl(
          apiClient: _OfflineApi(),
        ).getNotifications(),
        throwsException,
      );
    },
  );

  testWidgets('Zero review count suppresses a stale rating', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: RatingDisplay(rating: 4.9, reviewCount: 0)),
      ),
    );
    expect(find.text('Not rated'), findsOneWidget);
    expect(find.text('4.9'), findsNothing);
  });

  testWidgets('Review errors allow retry and show a truthful empty state', (
    tester,
  ) async {
    final repo = _Reviews();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith((ref) => _Auth()),
          reviewRepositoryProvider.overrideWithValue(repo),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const ReviewsRatingsScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Reviews could not be loaded.'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('No reviews yet'), findsOneWidget);
    expect(find.text('Not rated'), findsOneWidget);
    expect(repo.requests, 2);
  });

  for (final locale in ['en', 'gu', 'hi']) {
    for (final width in [320.0, 360.0, 393.0, 412.0]) {
      for (final scale in width == 320 ? [1.0, 1.5] : [1.0]) {
        testWidgets(
          'Home and navigation fit $width dp in $locale at $scale text scale and preserve shortcut coordinates',
          (tester) async {
            tester.view.physicalSize = Size(width, 852);
            tester.view.devicePixelRatio = 1;
            addTearDown(tester.view.resetPhysicalSize);
            addTearDown(tester.view.resetDevicePixelRatio);
            final container = ProviderContainer(
              overrides: [
                authProvider.overrideWith((ref) => _Auth()),
                bookingsNotifierProvider.overrideWith(
                  (ref) => BookingsNotifier(_BookingRepo()),
                ),
                myRidesProvider.overrideWith(_MyRides.new),
                notificationsProvider.overrideWith(
                  (ref) => NotificationsNotifier()..clearAll(),
                ),
                corridorsProvider.overrideWith(
                  (ref) async => [
                    {
                      'from': 'Ahmedabad',
                      'to': 'Rajkot',
                      'fromLat': 23.0225,
                      'fromLng': 72.5714,
                      'toLat': 22.3039,
                      'toLng': 70.8022,
                    },
                  ],
                ),
                searchRidesProvider.overrideWith((ref) async => []),
              ],
            );
            addTearDown(container.dispose);
            final router = GoRouter(
              routes: [
                GoRoute(
                  path: '/',
                  builder: (context, state) => Scaffold(
                    body: const HomeScreen(),
                    bottomNavigationBar: SahyanBottomNavigation(
                      currentIndex: 0,
                      onTap: (_) {},
                    ),
                  ),
                ),
                GoRoute(
                  path: '/search-results',
                  builder: (context, state) => const SearchResultsScreen(),
                ),
              ],
            );
            addTearDown(router.dispose);
            final boundaryKey = GlobalKey();
            await tester.pumpWidget(
              UncontrolledProviderScope(
                container: container,
                child: RepaintBoundary(
                  key: boundaryKey,
                  child: MaterialApp.router(
                    debugShowCheckedModeBanner: false,
                    builder: (context, child) => MediaQuery(
                      data: MediaQuery.of(
                        context,
                      ).copyWith(textScaler: TextScaler.linear(scale)),
                      child: child!,
                    ),
                    theme: AppTheme.light(Locale(locale)),
                    routerConfig: router,
                    locale: Locale(locale),
                    localizationsDelegates:
                        AppLocalizations.localizationsDelegates,
                    supportedLocales: AppLocalizations.supportedLocales,
                  ),
                ),
              ),
            );
            await tester.pumpAndSettle();
            expect(tester.takeException(), isNull);
            expect(find.text('P2P Corridor'), findsNothing);
            expect(find.textContaining('95%'), findsNothing);
            if (width == 393 &&
                scale == 1.0 &&
                Platform.environment['UPDATE_SCREENSHOTS'] == 'true') {
              await tester.runAsync(() async {
                final boundary =
                    boundaryKey.currentContext!.findRenderObject()!
                        as RenderRepaintBoundary;
                final image = await boundary.toImage(pixelRatio: 2);
                final bytes = await image.toByteData(
                  format: ui.ImageByteFormat.png,
                );
                final file = File('../screenshots/refinement/home_$locale.png');
                await file.parent.create(recursive: true);
                await file.writeAsBytes(bytes!.buffer.asUint8List());
                image.dispose();
              });
            }
            final shortcut = find.text('Ahmedabad → Rajkot');
            await tester.scrollUntilVisible(
              shortcut,
              200,
              scrollable: find.byType(Scrollable).first,
            );
            await tester.drag(
              find.byType(ListView).first,
              const Offset(0, -220),
            );
            await tester.pumpAndSettle();
            await tester.tap(shortcut);
            await tester.pumpAndSettle();
            final query = container.read(rideSearchQueryProvider);
            expect(query.origin, 'Ahmedabad');
            expect(query.destination, 'Rajkot');
            expect(query.originLocation!.latitude, 23.0225);
            expect(query.destinationLocation!.latitude, 22.3039);
            expect(
              find.textContaining(
                'No drivers are scheduled between Ahmedabad and Rajkot',
              ),
              findsOneWidget,
            );
            expect(tester.takeException(), isNull);
            if (locale == 'en' && width == 393 && scale == 1.0) {
              final broaden = find.text('Broaden Search (50 km)');
              await tester.scrollUntilVisible(
                broaden,
                100,
                scrollable: find.byType(Scrollable).last,
              );
              await tester.tap(broaden);
              await tester.pumpAndSettle();
              expect(
                container.read(rideSearchQueryProvider).maxPickupDistanceKm,
                50,
              );
              final slider = find.byType(Slider);
              await tester.scrollUntilVisible(
                slider,
                100,
                scrollable: find.byType(Scrollable).last,
              );
              await tester.pumpAndSettle();
              expect(tester.widget<Slider>(slider).value, 50);
              final gesture = await tester.startGesture(
                tester.getCenter(slider),
              );
              await gesture.moveBy(const Offset(40, 0));
              await tester.pump();
              expect(tester.widget<Slider>(slider).value, greaterThan(50));
              await gesture.up();
              await tester.pumpAndSettle();
              expect(
                container.read(rideSearchQueryProvider).maxPickupDistanceKm,
                greaterThan(50),
              );
            }
            await tester.pumpWidget(const SizedBox());
          },
        );
      }
    }
  }
}
