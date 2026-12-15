import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/config/app_region.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_theme.dart';
import '../../../../core/location/data/providers/geolocator_provider.dart';
import '../../../../core/location/domain/gps_provider.dart';
import '../../../../shared/models/location_model.dart';
import '../../../../shared/models/ride_model.dart';
import '../../../../shared/models/user_model.dart';
import '../../../../shared/widgets/bento/bento_widgets.dart';
import '../../../auth/presentation/auth_provider.dart';
import '../../../bookings/domain/booking_model.dart';
import '../../../bookings/presentation/bookings_provider.dart';
import '../../../notifications/presentation/providers/notifications_provider.dart';
import '../../../rides/presentation/rides_provider.dart';
import '../../../rides/presentation/widgets/location_search_bottom_sheet.dart';
import '../../../../shared/widgets/location_map_picker_sheet.dart';
import '../../../../app/providers/user_mode_provider.dart';
import '../widgets/hero_search_card.dart';
import '../../../../core/localization/l10n_extension.dart';
import '../../../../core/widgets/sahyan_avatar.dart';
import '../../../../shared/widgets/sahyan_logo.dart';

/// Search-first home with route shortcuts and current journey context.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  final TextEditingController _originController = TextEditingController(
    text: AppRegion.fallbackCity,
  );
  final TextEditingController _destinationController = TextEditingController(
    text: '',
  );

  LocationModel _originLocation = LocationModel.fromCoordinates(
    name: AppRegion.fallbackCity,
    latitude: AppRegion.fallbackLatitude,
    longitude: AppRegion.fallbackLongitude,
  );
  LocationModel _destinationLocation = LocationModel.fromCoordinates(
    name: '',
    latitude: 0,
    longitude: 0,
  );

  int _selectedSeats = 2;
  DateTime _selectedDate = DateTime.now();
  TimeOfDay _selectedTime = const TimeOfDay(hour: 17, minute: 30);

  static const List<Map<String, dynamic>> _quickCorridors = [
    {
      'from': 'Ahmedabad',
      'to': 'Vadodara',

      'fromLat': 23.0225,
      'fromLng': 72.5714,
      'toLat': 22.3072,
      'toLng': 73.1812,
      'viaHighway': 'NE1',
    },
    {
      'from': 'Surat',
      'to': 'Mumbai',

      'fromLat': 21.1702,
      'fromLng': 72.8311,
      'toLat': 19.0760,
      'toLng': 72.8777,
      'viaHighway': 'NH48',
    },
    {
      'from': 'Gandhinagar',
      'to': 'Ahmedabad',

      'fromLat': 23.2156,
      'fromLng': 72.6369,
      'toLat': 23.0225,
      'toLng': 72.5714,
      'viaHighway': 'SG Highway',
    },
    {
      'from': 'Rajkot',
      'to': 'Ahmedabad',

      'fromLat': 22.3039,
      'fromLng': 70.8022,
      'toLat': 23.0225,
      'toLng': 72.5714,
      'viaHighway': 'NH47',
    },
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final user = ref.read(authProvider).user;
      final city = user?.city.trim();
      if (city != null && city.isNotEmpty) {
        if (_originController.text.isEmpty ||
            _originController.text == 'Nagpur' ||
            _originController.text == AppRegion.fallbackCity) {
          setState(() {
            _originController.text = city;
            _originLocation = LocationModel.fromCoordinates(
              name: city,
              latitude: city == AppRegion.fallbackCity
                  ? AppRegion.fallbackLatitude
                  : 0,
              longitude: city == AppRegion.fallbackCity
                  ? AppRegion.fallbackLongitude
                  : 0,
            );
          });
        }
      }
      _loadGrantedUserLocation();
    });
  }

  Future<void> _loadGrantedUserLocation() async {
    final locationProvider = GeolocatorProvider();
    try {
      final permission = await locationProvider.checkPermission();
      if (permission != LocationPermissionStatus.granted ||
          !await locationProvider.isServiceEnabled()) {
        return;
      }

      final point = await locationProvider.getCurrentPosition().timeout(
        const Duration(seconds: 4),
        onTimeout: () => null,
      );
      if (point == null || !mounted) return;

      setState(() {
        _originLocation = LocationModel.fromCoordinates(
          name: 'Current location',
          latitude: point.latitude,
          longitude: point.longitude,
        );
        _originController.text = _originLocation.name;
      });
    } finally {
      await locationProvider.dispose();
    }
  }

  @override
  void dispose() {
    _originController.dispose();
    _destinationController.dispose();
    super.dispose();
  }

  void _swapLocations() {
    HapticFeedback.mediumImpact();
    setState(() {
      final tempText = _originController.text;
      _originController.text = _destinationController.text;
      _destinationController.text = tempText;

      final tempLoc = _originLocation;
      _originLocation = _destinationLocation;
      _destinationLocation = tempLoc;
    });
  }

  void _selectQuickCorridor(Map<String, dynamic> corridor) {
    HapticFeedback.selectionClick();
    setState(() {
      _originController.text = corridor['from'] as String;
      _destinationController.text = corridor['to'] as String;
      _originLocation = LocationModel.fromCoordinates(
        name: corridor['from'] as String,
        latitude: (corridor['fromLat'] as num?)?.toDouble() ?? 0,
        longitude: (corridor['fromLng'] as num?)?.toDouble() ?? 0,
      );
      _destinationLocation = LocationModel.fromCoordinates(
        name: corridor['to'] as String,
        latitude: (corridor['toLat'] as num?)?.toDouble() ?? 0,
        longitude: (corridor['toLng'] as num?)?.toDouble() ?? 0,
      );
    });
  }

  Future<void> _selectPickupLocation() async {
    final result = await LocationSearchBottomSheet.show(
      context: context,
      title: 'Select Pickup Hub',
      initialQuery: _originController.text,
      isPickup: true,
    );
    if (result != null && mounted) {
      setState(() {
        _originController.text = result.name;
        _originLocation = result;
      });
    }
  }

  Future<void> _selectDestinationLocation() async {
    final result = await LocationSearchBottomSheet.show(
      context: context,
      title: 'Select Destination Hub',
      initialQuery: _destinationController.text,
      isPickup: false,
    );
    if (result != null && mounted) {
      setState(() {
        _destinationController.text = result.name;
        _destinationLocation = result;
      });
    }
  }

  Future<void> _selectPickupOnMap() async {
    final result = await LocationMapPickerSheet.show(
      context: context,
      title: 'Choose Pickup on Map',
      initialLocation: _originLocation,
      isPickup: true,
    );
    if (result != null && mounted) {
      setState(() {
        _originController.text = result.name;
        _originLocation = result;
      });
    }
  }

  Future<void> _selectDestinationOnMap() async {
    final result = await LocationMapPickerSheet.show(
      context: context,
      title: 'Choose Destination on Map',
      initialLocation: _destinationLocation,
      isPickup: false,
    );
    if (result != null && mounted) {
      setState(() {
        _destinationController.text = result.name;
        _destinationLocation = result;
      });
    }
  }

  Future<void> _navigateToDateTimeSelection() async {
    final result = await context.push<Map<String, dynamic>>(
      '/travel-date-time',
      extra: {'date': _selectedDate, 'time': _selectedTime},
    );
    if (result != null && mounted) {
      final pickedDate = result['date'] as DateTime?;
      final pickedTime = result['time'] as TimeOfDay?;
      if (pickedDate != null && pickedTime != null) {
        setState(() {
          _selectedDate = pickedDate;
          _selectedTime = pickedTime;
        });
      }
    }
  }

  Future<void> _navigateToPassengerSelection() async {
    final result = await context.push<int>(
      '/passenger-selection',
      extra: _selectedSeats,
    );
    if (result != null && mounted) {
      setState(() {
        _selectedSeats = result;
      });
    }
  }

  void _handleSearch() {
    HapticFeedback.mediumImpact();
    final originText = _originController.text.trim();
    final destText = _destinationController.text.trim();

    if (originText.isEmpty || destText.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Choose your pickup and destination.'),
          backgroundColor: SahyanColors.urgentCoral,
        ),
      );
      return;
    }

    final depDate = DateTime(
      _selectedDate.year,
      _selectedDate.month,
      _selectedDate.day,
    );

    final activeOrigin = _originLocation.name == originText
        ? _originLocation
        : null;
    final activeDest = _destinationLocation.name == destText
        ? _destinationLocation
        : null;
    if (activeOrigin == null ||
        activeDest == null ||
        (activeOrigin.latitude == 0 && activeOrigin.longitude == 0) ||
        (activeDest.latitude == 0 && activeDest.longitude == 0)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Select each place from the suggestions or map before searching.',
          ),
        ),
      );
      return;
    }

    ref.read(rideSearchQueryProvider.notifier).state = RideSearchQuery(
      origin: originText,
      destination: destText,
      originLocation: activeOrigin,
      destinationLocation: activeDest,
      date: depDate,
      time: _selectedTime,
      seats: _selectedSeats,
    );

    context.push('/search-results');
  }

  String _getActiveCity(UserModel? user) {
    if (_originLocation.city.isNotEmpty && _originLocation.city != 'Nagpur') {
      return _originLocation.city;
    }
    if (_originLocation.name.isNotEmpty &&
        _originLocation.name != 'Current location' &&
        _originLocation.name != 'Nagpur') {
      if (_originLocation.name.contains(',')) {
        return _originLocation.name.split(',').last.trim();
      }
      return _originLocation.name;
    }
    if (user != null && user.city.trim().isNotEmpty) {
      return user.city.trim();
    }
    return AppRegion.fallbackCity;
  }

  Widget _buildRoleSelectorPill(UserModel? user) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final modeState = ref.watch(userModeProvider);
    final isDriver = modeState.isDriverMode;
    final isDriverEligible = user?.isDriverEligible ?? false;
    final activePillColor = isDark ? tokens.mint : tokens.brand;
    final activeTextColor = isDark ? AppColors.ink : AppColors.white;

    return Container(
      decoration: BoxDecoration(
        color: tokens.card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: tokens.border, width: 0.8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      padding: const EdgeInsets.all(4),
      child: Row(
        children: [
          // Passenger Mode Segment
          Expanded(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () {
                  HapticFeedback.selectionClick();
                  ref
                      .read(userModeProvider.notifier)
                      .setOperationalMode(OperationalMode.rider);
                },
                borderRadius: BorderRadius.circular(12),
                child: AnimatedContainer(
                  duration: Duration(
                    milliseconds: MediaQuery.disableAnimationsOf(context)
                        ? 0
                        : 200,
                  ),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  decoration: BoxDecoration(
                    color: !isDriver ? activePillColor : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.person_search_rounded,
                          size: 16,
                          color: !isDriver ? activeTextColor : tokens.muted,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          context.l10n.findRide,
                          style: TextStyle(
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: 12.5,
                            fontWeight: !isDriver
                                ? FontWeight.w700
                                : FontWeight.w600,
                            color: !isDriver ? activeTextColor : tokens.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),

          // Driver Mode Segment
          Expanded(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: () {
                  HapticFeedback.selectionClick();
                  if (isDriverEligible) {
                    ref
                        .read(userModeProvider.notifier)
                        .setOperationalMode(OperationalMode.driver);
                  } else {
                    context.push('/driver-onboarding');
                  }
                },
                borderRadius: BorderRadius.circular(12),
                child: AnimatedContainer(
                  duration: Duration(
                    milliseconds: MediaQuery.disableAnimationsOf(context)
                        ? 0
                        : 200,
                  ),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  decoration: BoxDecoration(
                    color: isDriver ? activePillColor : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.directions_car_rounded,
                          size: 16,
                          color: isDriver ? activeTextColor : tokens.muted,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          context.l10n.offerRide,
                          style: TextStyle(
                            fontFamily: 'Plus Jakarta Sans',
                            fontSize: 12.5,
                            fontWeight: isDriver
                                ? FontWeight.w700
                                : FontWeight.w600,
                            color: isDriver ? activeTextColor : tokens.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDriverModeCard(List<RideModel> myRides) {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final primaryAccent = isDark ? tokens.mint : tokens.brand;
    final upcomingRides = myRides
        .where(
          (r) =>
              r.status == RideStatus.scheduled || r.status == RideStatus.active,
        )
        .toList();
    final totalOpenSeats = upcomingRides.fold<int>(
      0,
      (sum, r) => sum + r.availableSeats,
    );

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: tokens.card,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: tokens.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: tokens.surfaceHigh,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  Icons.directions_car_filled_rounded,
                  color: primaryAccent,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Driver workspace',
                      style: TextStyle(
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: tokens.ink,
                      ),
                    ),
                    Text(
                      '${upcomingRides.length} upcoming ride${upcomingRides.length == 1 ? '' : 's'} \u2022 $totalOpenSeats seat${totalOpenSeats == 1 ? '' : 's'} open',
                      style: TextStyle(
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: 12.5,
                        color: tokens.muted,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () => context.push('/offer-ride'),
              icon: const Icon(Icons.add_circle_outline_rounded, size: 18),
              label: Text(context.l10n.offerRide),
              style: ElevatedButton.styleFrom(
                backgroundColor: primaryAccent,
                foregroundColor: isDark ? AppColors.ink : AppColors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(vertical: 13),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => context.push('/driver/rides'),
                  icon: const Icon(Icons.alt_route_rounded, size: 16),
                  label: const Text('Published rides'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => context.push('/vehicles'),
                  icon: const Icon(Icons.garage_outlined, size: 16),
                  label: const Text('My vehicles'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final unreadNotifs = ref.watch(notificationsProvider).unreadCount;
    final displayName = user?.name.split(' ').first ?? 'Traveler';
    final corridorsAsync = ref.watch(corridorsProvider);
    final quickCorridors = corridorsAsync.value ?? _quickCorridors;

    // Proactive Contextual Trip Awareness
    final bookingsAsync = ref.watch(bookingsNotifierProvider);
    final myRidesAsync = ref.watch(myRidesProvider);

    BookingModel? activeBooking;
    bookingsAsync.whenData((bookings) {
      for (final b in bookings) {
        if (b.status == BookingStatus.accepted ||
            b.status == BookingStatus.pending) {
          activeBooking = b;
          break;
        }
      }
    });

    RideModel? activeDriverRide;
    if (activeBooking == null) {
      myRidesAsync.whenData((rides) {
        for (final r in rides) {
          if (r.status == RideStatus.scheduled ||
              r.status == RideStatus.active) {
            activeDriverRide = r;
            break;
          }
        }
      });
    }

    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;
    final isDriverMode = ref.watch(userModeProvider).isDriverMode;
    final myRides = myRidesAsync.valueOrNull ?? const <RideModel>[];
    final bottomSpace = MediaQuery.paddingOf(context).bottom + 24;
    return Scaffold(
      backgroundColor: tokens.canvas,
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: EdgeInsets.fromLTRB(16, 8, 16, bottomSpace),
          children: [
            Row(
              children: [
                const Expanded(
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: SahyanLogo.horizontal(size: 28),
                  ),
                ),
                IconButton(
                  tooltip:
                      'Notifications${unreadNotifs > 0 ? ' ($unreadNotifs unread)' : ''}',
                  onPressed: () => context.push('/notifications'),
                  icon: Badge(
                    isLabelVisible: unreadNotifs > 0,
                    label: Text('$unreadNotifs'),
                    child: const Icon(Icons.notifications_outlined),
                  ),
                ),
                Semantics(
                  button: true,
                  label: context.l10n.navProfile,
                  child: InkWell(
                    onTap: () => context.push('/profile'),
                    borderRadius: BorderRadius.circular(24),
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: SahyanAvatar(
                        name: user?.name ?? displayName,
                        radius: 20,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: _selectPickupLocation,
                icon: const Icon(Icons.location_on_outlined, size: 16),
                label: Text(_getActiveCity(user)),
              ),
            ),
            Text(
              isDriverMode ? 'Ready to drive?' : context.l10n.whereHeading,
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w700,
                color: tokens.ink,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              isDriverMode
                  ? 'Manage your scheduled rides, open seats, and passenger requests.'
                  : context.l10n.findRideAlongRoute,
              style: TextStyle(fontSize: 15, color: tokens.muted),
            ),
            const SizedBox(height: 16),
            _buildRoleSelectorPill(user),
            const SizedBox(height: 12),
            if (isDriverMode) ...[
              _buildDriverModeCard(myRides),
              if (activeDriverRide != null || activeBooking != null) ...[
                const SizedBox(height: 16),
                _ActiveJourneyCard(
                  booking: activeBooking,
                  driverRide: activeDriverRide,
                  onTap: () => context.push(
                    activeDriverRide != null ? '/driver/rides' : '/bookings',
                  ),
                ),
              ],
            ] else ...[
              HeroSearchCard(
                originController: _originController,
                destinationController: _destinationController,
                onSwap: _swapLocations,
                onSelectCorridor: _selectQuickCorridor,
                selectedDate: _selectedDate,
                selectedTime: _selectedTime,
                onPickDateTime: _navigateToDateTimeSelection,
                onOpenDateTime: _navigateToDateTimeSelection,
                selectedSeats: _selectedSeats,
                onSeatsChanged: (val) => setState(() => _selectedSeats = val),
                onOpenPassengers: _navigateToPassengerSelection,
                onSearch: _handleSearch,
                popularCorridors: const [],
                onTapPickup: _selectPickupLocation,
                onTapDestination: _selectDestinationLocation,
                onSelectPickupOnMap: _selectPickupOnMap,
                onSelectDestinationOnMap: _selectDestinationOnMap,
                onOriginLocationSelected: (loc) =>
                    setState(() => _originLocation = loc),
                onDestinationLocationSelected: (loc) =>
                    setState(() => _destinationLocation = loc),
              ),
              if (activeBooking != null || activeDriverRide != null) ...[
                const SizedBox(height: 16),
                _ActiveJourneyCard(
                  booking: activeBooking,
                  driverRide: activeDriverRide,
                  onTap: () => context.push(
                    activeBooking != null ? '/bookings' : '/offer-ride',
                  ),
                ),
              ],
            ],
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: tokens.surfaceHigh,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      context.l10n.sharedJourneyMessage,
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w600,
                        color: tokens.ink,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Icon(
                    Icons.alt_route_rounded,
                    size: 48,
                    color: primaryAccent,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            Text(
              context.l10n.popularRoutesTitle,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w700,
                color: tokens.ink,
              ),
            ),
            const SizedBox(height: 8),
            for (final corridor in quickCorridors.take(4)) ...[
              Material(
                color: tokens.card,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: BorderSide(color: tokens.border),
                ),
                child: ListTile(
                  title: Text(
                    '${corridor['from']} → ${corridor['to']}',
                    style: TextStyle(color: tokens.ink),
                  ),
                  subtitle: Text(
                    context.l10n.routeShortcutHint,
                    style: TextStyle(color: tokens.muted),
                  ),
                  trailing: Icon(
                    Icons.chevron_right_rounded,
                    color: tokens.muted,
                  ),
                  onTap: () {
                    _selectQuickCorridor(corridor);
                    _handleSearch();
                  },
                ),
              ),
              const SizedBox(height: 8),
            ],
            const SizedBox(height: 8),
            TextButton.icon(
              onPressed: () => context.push('/safety-center'),
              icon: const Icon(Icons.shield_outlined),
              label: Text(context.l10n.safetyCenter),
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Subordinate Modular Components
// ─────────────────────────────────────────────────────────────────────────────

/// Contextual Active Journey Card anchored when a ride or booking exists
class _ActiveJourneyCard extends StatelessWidget {
  final BookingModel? booking;
  final RideModel? driverRide;
  final VoidCallback onTap;

  const _ActiveJourneyCard({
    this.booking,
    this.driverRide,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDriver = driverRide != null;
    final title = isDriver ? 'Your Published Ride' : 'Upcoming Booked Ride';
    final origin = isDriver
        ? driverRide!.origin.city.isNotEmpty
              ? driverRide!.origin.city
              : driverRide!.origin.name
        : booking!.pickup.name;
    final dest = isDriver
        ? driverRide!.destination.city.isNotEmpty
              ? driverRide!.destination.city
              : driverRide!.destination.name
        : booking!.drop.name;
    final statusText = isDriver
        ? 'Active Route'
        : (booking!.status == BookingStatus.accepted ? 'Confirmed' : 'Pending');

    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;

    return BentoContainer(
      onTap: onTap,
      padding: const EdgeInsets.all(16),
      borderRadius: BorderRadius.circular(18),
      borderSide: BorderSide(
        color: tokens.border,
        width: 0.8,
      ),
      color: tokens.card,
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: tokens.surfaceHigh,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              Icons.directions_car_filled_rounded,
              color: primaryAccent,
              size: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: 'Plus Jakarta Sans',
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: primaryAccent,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 1.5,
                      ),
                      decoration: BoxDecoration(
                        color: tokens.surfaceHigh,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        statusText,
                        style: TextStyle(
                          fontFamily: 'Plus Jakarta Sans',
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color: primaryAccent,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  '$origin → $dest',
                  style: TextStyle(
                    fontFamily: 'Plus Jakarta Sans',
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: tokens.ink,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Icon(
            Icons.chevron_right_rounded,
            color: primaryAccent,
            size: 20,
          ),
        ],
      ),
    );
  }
}

/// Tactile Quick Action Tile with micro-press scale feedback
