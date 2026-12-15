import '../../../auth/presentation/auth_provider.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_radii.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../app/theme/app_typography.dart';
import '../../../../core/widgets/sahyan_app_bar.dart';
import '../../../../core/widgets/sahyan_avatar.dart';
import '../../../../core/widgets/sahyan_button.dart';
import '../../../../core/widgets/sahyan_card.dart';
import '../../../../core/network/socket_client.dart';
import '../../../../core/services/driver_location_service.dart';
import '../../../../shared/models/ride_model.dart';
import '../../../../shared/widgets/sahyan_route_map.dart';
import '../../../../core/services/route_service.dart';
import '../../../bookings/domain/booking_model.dart';
import '../../../bookings/presentation/bookings_provider.dart';
import '../../../rides/presentation/rides_provider.dart';

class DriverActiveRideScreen extends ConsumerStatefulWidget {
  final RideModel? initialRide;

  const DriverActiveRideScreen({super.key, this.initialRide});

  @override
  ConsumerState<DriverActiveRideScreen> createState() =>
      _DriverActiveRideScreenState();
}

class _DriverActiveRideScreenState
    extends ConsumerState<DriverActiveRideScreen> {
  late RideModel? _ride;
  final Map<String, TextEditingController> _pinControllers = {};
  final Set<String> _verifiedPassengers = {};
  bool _isCompleting = false;
  bool _gpsStreaming = false;

  TextEditingController _getPinController(String key) {
    return _pinControllers.putIfAbsent(key, () => TextEditingController());
  }

  StreamSubscription<bool>? _gpsInterruptedSub;
  bool _isShowingGpsAlert = false;

  @override
  void initState() {
    super.initState();
    _ride = widget.initialRide;
    _startGpsStream();
    _listenToGpsInterruption();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_ride != null && _ride!.id.isNotEmpty) {
        ref
            .read(driverRequestsNotifierProvider.notifier)
            .fetchDriverRequests(status: 'accepted', rideId: _ride!.id);
      }
    });
  }

  void _listenToGpsInterruption() {
    _gpsInterruptedSub = DriverLocationService.instance.gpsInterruptedStream
        .listen((isInterrupted) {
          if (!mounted) return;
          if (isInterrupted && !_isShowingGpsAlert) {
            _isShowingGpsAlert = true;
            showDialog<void>(
              context: context,
              barrierDismissible: false,
              builder: (dialogCtx) {
                return PopScope(
                  canPop: false,
                  child: AlertDialog(
                    backgroundColor: AppColors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppRadii.lg),
                    ),
                    icon: const Icon(
                      Icons.location_off_rounded,
                      color: AppColors.error,
                      size: 48,
                    ),
                    title: Text(
                      'Safety Alert',
                      style: AppTypography.sectionHeader.copyWith(
                        color: AppColors.error,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    content: Text(
                      'Safety Alert: GPS is required during active shared trips. Re-enable location to resume.',
                      style: AppTypography.bodyMedium.copyWith(
                        color: AppColors.primaryText,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                );
              },
            ).then((_) {
              _isShowingGpsAlert = false;
            });
          } else if (!isInterrupted && _isShowingGpsAlert) {
            _isShowingGpsAlert = false;
            Navigator.of(context, rootNavigator: true).pop();
          }
        });
  }

  /// Start GPS streaming if on a native platform with a valid ride ID.
  Future<void> _startGpsStream() async {
    final rideId = _ride?.id;
    final isRunningInTest = WidgetsBinding.instance.runtimeType
        .toString()
        .contains('Test');
    if (rideId == null || kIsWeb || isRunningInTest || ref.read(authProvider).user?.preferences.locationSharing == false) return;

    try {
      final socketClient = SocketClient.instance;
      socketClient.connect();
      socketClient.joinRideRoom(rideId, _ride!.driverId, 'driver');

      final started = await DriverLocationService.instance.startStreaming(
        rideId,
      );
      if (mounted) setState(() => _gpsStreaming = started);
    } catch (e) {
      debugPrint('[DriverActiveRide] GPS start error: $e');
    }
  }

  /// Stop GPS streaming and leave the socket room.
  Future<void> _stopGpsStream() async {
    final rideId = _ride?.id;
    if (WidgetsBinding.instance.runtimeType.toString().contains('Test')) return;
    await DriverLocationService.instance.stopStreaming();
    if (rideId != null && !kIsWeb) {
      SocketClient.instance.leaveRideRoom(rideId);
    }
    debugPrint('[DriverActiveRide] GPS streaming stopped.');
  }

  @override
  void dispose() {
    _gpsInterruptedSub?.cancel();
    for (final controller in _pinControllers.values) {
      controller.dispose();
    }
    _stopGpsStream();
    super.dispose();
  }

  Future<void> _verifyPassengerPin({
    required String bookingOrPassengerId,
  }) async {
    final controller = _getPinController(bookingOrPassengerId);
    final enteredPin = controller.text.trim();
    if (!RegExp(r'^\d{4}$').hasMatch(enteredPin)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text("Enter the passenger's 4-digit boarding PIN."),
        ),
      );
      return;
    }
    try {
      final success = await ref
          .read(driverRequestsNotifierProvider.notifier)
          .verifyBoardingPin(bookingOrPassengerId, enteredPin);
      if (!mounted) return;
      if (success) {
        setState(() {
          _verifiedPassengers.add(bookingOrPassengerId);
          controller.clear();
        });
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            success
                ? 'Passenger boarding confirmed.'
                : 'PIN could not be verified. Check with the passenger.',
          ),
        ),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Boarding could not be confirmed. Check your connection and retry.',
          ),
        ),
      );
    }
  }

  Future<void> _handleCompleteJourney() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadii.lg),
        ),
        title: Text('Complete Journey?', style: AppTypography.sectionHeader),
        content: Text(
          'Confirm that all passengers have arrived at their destinations. Payment status is available in each booking.',
          style: AppTypography.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primaryForest,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text(
              'Complete Trip',
              style: TextStyle(color: AppColors.white),
            ),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() => _isCompleting = true);

    try {
      if (_ride == null) throw StateError('No selected ride');
      final completed = await ref
          .read(myRidesProvider.notifier)
          .completeTrip(_ride!.id);
      await _stopGpsStream();
      if (!mounted) return;
      setState(() {
        _ride = completed;
        _isCompleting = false;
      });
      context.go('/journey-completed', extra: completed);
    } catch (_) {
      if (!mounted) return;
      setState(() => _isCompleting = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Journey could not be completed. Check your connection and retry.',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final originName = _ride?.origin.name ?? 'Pickup unavailable';
    final destName = _ride?.destination.name ?? 'Destination unavailable';
    final bookings = ref.watch(driverRequestsNotifierProvider).asData?.value;
    final totalContribution = bookings
        ?.where((b) => b.rideId == _ride?.id && (b.isAccepted || b.isCompleted))
        .fold<double>(0, (sum, b) => sum + b.totalContribution);

    return Scaffold(
      backgroundColor: AppColors.warmBackground,
      appBar: SahyanAppBar(
        title: 'Your journey',
        subtitle: 'Route and passenger boarding',
        showBackButton: true,
        actions: [
          IconButton(
            icon: const Icon(
              Icons.shield_outlined,
              color: AppColors.primaryForest,
            ),
            tooltip: 'Safety Hub',
            onPressed: () => context.push('/safety-center', extra: _ride),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.containerMargin,
            vertical: AppSpacing.md,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SahyanCard(
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$originName to $destName',
                      style: AppTypography.sectionHeader,
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    Text(
                      _gpsStreaming
                          ? 'Location sharing active'
                          : 'Location sharing unavailable',
                      style: AppTypography.bodySmall,
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    const Text(
                      'Confirm each passenger with their boarding PIN. Complete the journey after everyone arrives.',
                    ),
                  ],
                ),
              ),
              if (_ride != null) ...[
                const SizedBox(height: AppSpacing.md),
                ClipRRect(
                  borderRadius: BorderRadius.circular(AppRadii.md),
                  child: SahyanRouteMap(
                    origin: _ride!.origin,
                    destination: _ride!.destination,
                    height: 190,
                    showControls: true,
                    polylinePoints:
                        _ride!.route?.encodedPolyline.isNotEmpty == true
                        ? RouteService.decodePolyline(
                            _ride!.route!.encodedPolyline,
                          )
                        : const [],
                  ),
                ),
              ],
              const SizedBox(height: AppSpacing.md),
              // Passenger Manifest & Check-in Header
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      'Passenger boarding',
                      style: AppTypography.sectionHeader.copyWith(fontSize: 16),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.sm,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.softForest,
                      borderRadius: BorderRadius.circular(AppRadii.full),
                    ),
                    child: Text(
                      totalContribution == null
                          ? 'Contribution unavailable'
                          : 'Booked: ₹${totalContribution.toStringAsFixed(0)}',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.primaryForest,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.sm),

              // Passenger Manifest & Dynamic PIN Verification
              ..._buildPassengerManifest(ref),

              const SizedBox(height: AppSpacing.xl),

              // Complete Journey Action
              SahyanButton(
                text: 'Complete Journey',
                icon: Icons.check_circle_rounded,
                isLoading: _isCompleting,
                isFullWidth: true,
                onPressed: _handleCompleteJourney,
              ),

              const SizedBox(height: AppSpacing.sm),

              SahyanButton(
                text: 'Emergency Assistance',
                variant: SahyanButtonVariant.destructive,
                icon: Icons.emergency_rounded,
                isFullWidth: true,
                onPressed: () => context.push('/safety-center', extra: _ride),
              ),

              const SizedBox(height: AppSpacing.lg),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _buildPassengerManifest(WidgetRef ref) {
    final driverRequestsAsync = ref.watch(driverRequestsNotifierProvider);

    return driverRequestsAsync.maybeWhen(
      data: (bookings) {
        final acceptedBookings = bookings.where((b) {
          if (_ride != null && _ride!.id.isNotEmpty) {
            return b.rideId == _ride!.id &&
                (b.status == BookingStatus.accepted ||
                    b.status == BookingStatus.completed);
          }
          return false;
        }).toList();

        if (acceptedBookings.isNotEmpty) {
          return acceptedBookings.map((booking) {
            final isBoarded =
                booking.boardedAt != null ||
                _verifiedPassengers.contains(booking.id);
            final controller = _getPinController(booking.id);

            return Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.sm),
              child: SahyanCard(
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Column(
                  children: [
                    Row(
                      children: [
                        SahyanAvatar(name: booking.passengerName, radius: 18),
                        const SizedBox(width: AppSpacing.sm),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                booking.passengerName,
                                style: AppTypography.bodyMedium.copyWith(
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              Text(
                                '${booking.requestedSeats} Seat(s) · Pickup: ${booking.pickup.name}',
                                style: AppTypography.caption,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                        if (isBoarded)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppSpacing.sm,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.softForest,
                              borderRadius: BorderRadius.circular(AppRadii.sm),
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.check_circle_rounded,
                                  size: 14,
                                  color: AppColors.primaryForest,
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  'Boarded',
                                  style: AppTypography.caption.copyWith(
                                    color: AppColors.primaryForest,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          )
                        else
                          Text(
                            'Pending PIN',
                            style: AppTypography.caption.copyWith(
                              color: AppColors.mutedRust,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                      ],
                    ),
                    if (!isBoarded) ...[
                      const SizedBox(height: AppSpacing.sm),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: controller,
                              keyboardType: TextInputType.number,
                              maxLength: 4,
                              style: AppTypography.bodyMedium,
                              decoration: InputDecoration(
                                isDense: true,
                                counterText: '',
                                hintText: 'Enter 4-digit boarding PIN',
                                hintStyle: AppTypography.caption,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: AppSpacing.sm,
                                  vertical: 10,
                                ),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(
                                    AppRadii.sm,
                                  ),
                                  borderSide: const BorderSide(
                                    color: AppColors.border,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: AppSpacing.sm),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primaryForest,
                              minimumSize: const Size(80, 42),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 16,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(
                                  AppRadii.sm,
                                ),
                              ),
                            ),
                            onPressed: () => _verifyPassengerPin(
                              bookingOrPassengerId: booking.id,
                            ),
                            child: const Text(
                              'Verify',
                              style: TextStyle(color: AppColors.white),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            );
          }).toList();
        }

        return _buildDefaultPassengerManifest();
      },
      loading: () => [const Center(child: CircularProgressIndicator())],
      error: (_, _) => [
        TextButton.icon(
          onPressed: () => ref
              .read(driverRequestsNotifierProvider.notifier)
              .fetchDriverRequests(status: 'accepted', rideId: _ride?.id),
          icon: const Icon(Icons.refresh),
          label: const Text('Passenger list unavailable. Retry'),
        ),
      ],
      orElse: () => _buildDefaultPassengerManifest(),
    );
  }

  List<Widget> _buildDefaultPassengerManifest() => [
    const SahyanCard(
      child: Padding(
        padding: EdgeInsets.all(AppSpacing.md),
        child: Text('No confirmed passengers for this ride.'),
      ),
    ),
  ];
}
