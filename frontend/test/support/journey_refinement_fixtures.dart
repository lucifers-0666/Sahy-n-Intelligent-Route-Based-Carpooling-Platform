import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/core/localization/app_locale_provider.dart';
import 'package:sahyan/features/auth/presentation/auth_provider.dart';
import 'package:sahyan/features/bookings/data/bookings_repository.dart';
import 'package:sahyan/features/bookings/domain/booking_model.dart';
import 'package:sahyan/features/bookings/presentation/bookings_provider.dart';
import 'package:sahyan/features/bookings/presentation/screens/booking_confirmation_screen.dart';
import 'package:sahyan/features/bookings/presentation/screens/booking_details_screen.dart';
import 'package:sahyan/features/bookings/presentation/screens/bookings_hub_screen.dart';
import 'package:sahyan/features/rides/presentation/screens/ride_details_screen.dart';
import 'package:sahyan/features/trip/presentation/screens/active_journey_screen.dart';
import 'package:sahyan/features/trip/presentation/screens/driver_active_ride_screen.dart';
import 'package:sahyan/features/trip/presentation/screens/journey_completed_screen.dart';
import 'package:sahyan/features/trip/presentation/screens/live_ride_tracking_screen.dart';
import 'package:sahyan/features/vehicles/domain/vehicle_model.dart';
import 'package:sahyan/shared/models/location_model.dart';
import 'package:sahyan/shared/models/ride_model.dart';
import 'package:sahyan/l10n/generated/app_localizations.dart';
import 'refinement_fixtures.dart';
import 'package:sahyan/features/bookings/presentation/screens/trip_receipt_screen.dart';

const fixtureOrigin = LocationModel(
  name: 'Ahmedabad',
  address: 'Academic pickup, Ahmedabad',
  city: 'Ahmedabad',
  latitude: 23.0225,
  longitude: 72.5714,
);
const fixtureDestination = LocationModel(
  name: 'Rajkot',
  address: 'Academic drop, Rajkot',
  city: 'Rajkot',
  latitude: 22.3039,
  longitude: 70.8022,
);
final journeyRide = RideModel(
  id: 'academic-ride',
  driverId: 'academic-driver',
  driverName: 'Academic Test Driver',
  driverRating: 0,
  isDriverVerified: false,
  vehicle: const VehicleModel(
    id: 'academic-vehicle',
    ownerId: 'academic-driver',
    registrationNumber: 'TEST VEHICLE',
    vehicleType: 'sedan',
    make: 'Test',
    model: 'Sedan',
    year: 2026,
    color: 'White',
    seatCapacity: 4,
  ),
  origin: fixtureOrigin,
  destination: fixtureDestination,
  dateTime: DateTime(2026, 12, 20, 9),
  departureTime: '09:00 AM',
  estimatedArrival: '',
  availableSeats: 2,
  totalSeats: 3,
  contributionPerSeat: 320,
  status: RideStatus.active,
  amenities: const ['AC'],
);
BookingModel journeyBooking({
  BookingStatus status = BookingStatus.accepted,
  String? pin = '7316',
  bool paid = true,
  bool locked = false,
}) => BookingModel(
  id: 'academic-booking',
  rideId: journeyRide.id,
  ride: journeyRide,
  passengerId: academicUser.id,
  requestedSeats: 1,
  contributionPerSeat: 320,
  totalContribution: 320,
  status: status,
  paymentStatus: paid ? 'paid' : 'pending',
  boardingPinLocked: locked,
  pickup: fixtureOrigin,
  drop: fixtureDestination,
  pin: pin,
  createdAt: DateTime(2026, 12, 13, 10),
);

// Read-only academic data. All mutation methods fail before reaching any service.
class JourneyFixtureRepository implements BookingsRepository {
  final bool failVerification;
  final bool failRefresh;
  JourneyFixtureRepository({
    this.failVerification = true,
    this.failRefresh = false,
  });
  @override
  Future<List<BookingModel>> getMyBookings({
    String? status,
    int page = 1,
    int limit = 20,
  }) async => [journeyBooking()];
  @override
  Future<List<BookingModel>> getDriverBookingRequests({
    String? status,
    String? rideId,
    int page = 1,
    int limit = 50,
  }) async => [journeyBooking()];
  @override
  Future<BookingModel> getBookingById(String id) async {
    if (failRefresh) throw StateError('Controlled offline fixture');
    return journeyBooking();
  }

  @override
  Future<bool> verifyBoardingPin(String id, String pin) async {
    if (failVerification) throw StateError('Controlled offline fixture');
    return false;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      throw UnsupportedError('Fixture mutations disabled');
}

class JourneyFixtureApp extends StatelessWidget {
  final String screen;
  final double textScale;
  final Locale locale;
  final JourneyFixtureRepository? repository;
  const JourneyFixtureApp({
    super.key,
    required this.screen,
    this.textScale = 1,
    this.locale = const Locale('en'),
    this.repository,
  });
  @override
  Widget build(BuildContext context) {
    final booking = journeyBooking();
    final Widget child = switch (screen) {
      'ride' => RideDetailsScreen(initialRide: journeyRide),
      'booking' => BookingDetailsScreen(initialBooking: booking),
      'booking-empty' => const BookingDetailsScreen(),
      'confirmation' => const BookingConfirmationScreen(),
      'journey-no-pin' => ActiveJourneyScreen(
        initialBooking: journeyBooking(pin: null),
      ),
      'journey-unpaid' => ActiveJourneyScreen(
        initialBooking: journeyBooking(pin: null, paid: false),
      ),
      'journey' => ActiveJourneyScreen(initialBooking: booking),
      'driver' => DriverActiveRideScreen(initialRide: journeyRide),
      'completed' => JourneyCompletedScreen(
        booking: journeyBooking(status: BookingStatus.completed),
      ),
      'receipt' => TripReceiptScreen(
        booking: journeyBooking(status: BookingStatus.completed),
      ),
      'tracking' => LiveRideTrackingScreen(booking: booking),
      _ => const BookingsHubScreen(),
    };
    return ProviderScope(
      overrides: [
        authProvider.overrideWith((ref) => FixtureAuthNotifier(true)),
        appLocaleProvider.overrideWith((ref) => AppLocaleNotifier(null)),
        bookingsRepositoryProvider.overrideWithValue(
          repository ?? JourneyFixtureRepository(),
        ),
        activeBookingProvider.overrideWith(
          (ref) => screen == 'booking-empty'
              ? null
              : screen == 'confirmation'
              ? journeyBooking(
                  status: BookingStatus.pending,
                  paid: false,
                  pin: null,
                )
              : booking,
        ),
      ],
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(locale),
        locale: locale,
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: child,
      ),
    );
  }
}
