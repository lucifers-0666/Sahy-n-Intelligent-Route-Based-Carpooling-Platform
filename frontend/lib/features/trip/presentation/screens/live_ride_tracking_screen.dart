import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../widgets/journey_actions.dart';
import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_map/flutter_map.dart' as fmap;
import 'package:latlong2/latlong.dart';
import 'package:sahyan/core/widgets/design_system.dart';
import 'package:sahyan/core/network/socket_client.dart';
import 'package:sahyan/features/bookings/domain/booking_model.dart';
import 'package:sahyan/features/rides/domain/services/route_geometry_service.dart';
import 'package:sahyan/features/vehicles/domain/vehicle_type.dart';
import 'package:sahyan/features/trip/presentation/widgets/sos_action_bottom_sheet.dart';
import 'package:sahyan/shared/models/location_model.dart';
import 'package:sahyan/shared/widgets/sahyan_route_map.dart';

class LiveRideTrackingScreen extends ConsumerStatefulWidget {
  final String? originName;
  final String? destinationName;
  final String? driverName;
  final double? driverRating;
  final String? vehicleInfo;
  final VehicleType vehicleType;
  final BookingModel? booking;

  /// The active ride ID used to subscribe to the Socket.IO room.
  final String? rideId;

  /// The current user ID (passenger) for joining the socket room.
  final String? userId;

  const LiveRideTrackingScreen({
    super.key,
    this.originName,
    this.destinationName,
    this.driverName,
    this.driverRating,
    this.vehicleInfo,
    this.vehicleType = VehicleType.sedan,
    this.booking,
    this.rideId,
    this.userId,
  });

  @override
  ConsumerState<LiveRideTrackingScreen> createState() => _LiveRideTrackingScreenState();
}

class _LiveRideTrackingScreenState extends ConsumerState<LiveRideTrackingScreen> {
  // ── Location init ────────────────────────────────────────────────────────
  late LocationModel _origin;
  late LocationModel _destination;

  // ── Route geometry ───────────────────────────────────────────────────────
  List<LatLng> _polylinePoints = [];
  fmap.LatLngBounds? _bounds;
  String _highwayCorridor = 'Route pending';
  bool _isLoadingRoute = true;

  // ── Real-time driver state ───────────────────────────────────────────────
  LatLng? _driverPosition;
  double _driverHeading = 0.0;
  double _liveSpeedKmh = 0.0;
  double _remainingKm = 0;
  DateTime? _lastPacketAt;
  StreamSubscription<DriverLocationPayload>? _locationSub;
  StreamSubscription<Map<String, dynamic>>? _gpsInterruptedSub;
  String? _driverGpsWarning;

  Timer? _healthTimer;
  bool _joinedRoom = false;

  // ── Connection health ────────────────────────────────────────────────
  StreamSubscription<SocketConnectionState>? _connectionSub;

  // ── UI state ─────────────────────────────────────────────────────────────
  bool _followVehicle = true;
  bool _is3DTilt = false;

  // ── Stop / Halt Detection Engine ──────────────────────────────────────────
  DateTime? _haltStartedAt;
  bool _isVehicleHalted = false;

  @override
  void initState() {
    super.initState();
    _initLocations();
    _loadRouteGeometry();
    _initTelematics();
    _healthTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (mounted) setState(() {});
    });
  }

  // ── Location setup ───────────────────────────────────────────────────────

  void _initLocations() {
    _origin =
        widget.booking?.pickup ??
        LocationModel.fromCoordinates(
          name: widget.originName ?? 'Pickup unavailable',
          latitude: 0,
          longitude: 0,
        );
    _destination =
        widget.booking?.drop ??
        LocationModel.fromCoordinates(
          name: widget.destinationName ?? 'Destination unavailable',
          latitude: 0,
          longitude: 0,
        );
  }

  bool get _hasRouteCoordinates =>
      (_origin.latitude != 0 || _origin.longitude != 0) &&
      (_destination.latitude != 0 || _destination.longitude != 0);

  // ── Route geometry ───────────────────────────────────────────────────────

  Future<void> _loadRouteGeometry() async {
    if (!_hasRouteCoordinates ||
        WidgetsBinding.instance.runtimeType.toString().contains('Test')) {
      _isLoadingRoute = false;
      return;
    }
    try {
      final result = await RouteGeometryService.calculateRoute(
        origin: _origin,
        destination: _destination,
      );
      if (!mounted) return;
      setState(() {
        _polylinePoints = result.polylinePoints;
        _bounds = result.bounds;
        _highwayCorridor = result.highwayCorridor;
        _remainingKm = result.distanceKm;
        _isLoadingRoute = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isLoadingRoute = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Route unavailable. Please try again.'),
          backgroundColor: SahyanColors.urgentCoral,
        ),
      );
    }
  }

  // ── Telematics: socket or simulation fallback ────────────────────────────

  void _initTelematics() {
    final rideId = widget.rideId ?? widget.booking?.rideId;
    final userId = widget.userId ?? widget.booking?.passengerId;
    if (rideId == null ||
        rideId.isEmpty ||
        userId == null ||
        userId.isEmpty ||
        WidgetsBinding.instance.runtimeType.toString().contains('Test')) {
      return;
    }
    try {
      final socketClient = SocketClient.instance;
      socketClient.connect();
      _connectionSub = socketClient.connectionState.listen((_) {
        if (mounted) setState(() {});
      });
      socketClient.joinRideRoom(rideId, userId, 'passenger');
      _joinedRoom = true;
      _locationSub = socketClient
          .onDriverLocation(rideId)
          .listen(
            _onDriverLocationPayload,
            onError: (_) {
              if (mounted) {
                setState(() {
                  _driverGpsWarning =
                      'Location updates unavailable. Waiting to reconnect.';
                });
              }
            },
          );
      _gpsInterruptedSub = socketClient.onGpsInterrupted(rideId).listen((_) {
        if (mounted) {
          setState(() {
            _driverGpsWarning = 'Driver location sharing interrupted.';
          });
        }
      });
    } catch (_) {
      _driverGpsWarning = 'Location updates unavailable. Waiting to reconnect.';
    }
  }

  void _onDriverLocationPayload(DriverLocationPayload payload) {
    if (!mounted ||
        !payload.latitude.isFinite ||
        !payload.longitude.isFinite ||
        payload.latitude.abs() > 90 ||
        payload.longitude.abs() > 180 ||
        payload.timestamp.isAfter(
          DateTime.now().add(const Duration(seconds: 30)),
        ) ||
        (_lastPacketAt != null && payload.timestamp.isBefore(_lastPacketAt!))) {
      return;
    }

    final newPos = LatLng(payload.latitude, payload.longitude);
    final remaining = _haversineDistanceKm(
      newPos.latitude,
      newPos.longitude,
      _destination.latitude,
      _destination.longitude,
    );
    final speed = payload.speed >= 0 ? payload.speed : 0.0;
    _updateHaltState(speed);

    setState(() {
      _driverPosition = newPos;
      _driverHeading = payload.heading;
      _liveSpeedKmh = speed;
      _remainingKm = remaining;
      _lastPacketAt = payload.timestamp;
      _driverGpsWarning = null;
    });
  }

  void _updateHaltState(double speed) {
    final now = DateTime.now();
    if (speed < 3.0) {
      _haltStartedAt ??= now;
      final elapsedSec = now.difference(_haltStartedAt!).inSeconds;
      if (elapsedSec >= 20) {
        _isVehicleHalted = true;
      }
    } else if (speed > 10.0) {
      _haltStartedAt = null;
      _isVehicleHalted = false;
    }
  }

  // ── ETA / Haversine ──────────────────────────────────────────────────────

  double _haversineDistanceKm(
    double lat1,
    double lon1,
    double lat2,
    double lon2,
  ) {
    const r = 6371.0; // Earth radius km
    final dLat = _toRad(lat2 - lat1);
    final dLon = _toRad(lon2 - lon1);
    final a =
        math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(_toRad(lat1)) *
            math.cos(_toRad(lat2)) *
            math.sin(dLon / 2) *
            math.sin(dLon / 2);
    final c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
    return r * c;
  }

  double _toRad(double deg) => deg * math.pi / 180.0;

  // ── Connection & Stale GPS health ─────────────────────────────────────────

  /// Calculates telemetry age in seconds
  int get _locationAgeSeconds {
    if (_lastPacketAt == null) return 999999;
    return DateTime.now().difference(_lastPacketAt!).inSeconds;
  }

  /// Live GPS fix: received within 10 seconds
  bool get _isLiveGps {
    return _locationAgeSeconds < 10;
  }

  /// Degraded GPS fix: received between 10 and 30 seconds ago
  bool get _isDegradedGps {
    return _locationAgeSeconds >= 10 && _locationAgeSeconds <= 30;
  }

  /// Stale GPS fix: no update received for > 30 seconds
  bool get _isStaleGps {
    return _lastPacketAt != null && _locationAgeSeconds > 30;
  }

  /// Calculates perpendicular distance from coordinate to polyline segment in km
  double _distanceToSegmentKm(LatLng p, LatLng a, LatLng b) {
    final x = p.longitude;
    final y = p.latitude;
    final x1 = a.longitude;
    final y1 = a.latitude;
    final x2 = b.longitude;
    final y2 = b.latitude;

    final dx = x2 - x1;
    final dy = y2 - y1;
    if (dx == 0 && dy == 0) {
      return _haversineDistanceKm(y, x, y1, x1);
    }

    final t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
    final clampedT = t.clamp(0.0, 1.0);
    final projLat = y1 + clampedT * dy;
    final projLng = x1 + clampedT * dx;

    return _haversineDistanceKm(y, x, projLat, projLng);
  }

  /// Detects whether the active vehicle has drifted off the designated highway route corridor (> 450m)
  bool get _isOffRoute {
    if (!_isLiveGps || _driverPosition == null || _polylinePoints.length < 2) {
      return false;
    }
    double minDistance = double.infinity;
    for (int i = 0; i < _polylinePoints.length - 1; i++) {
      final d = _distanceToSegmentKm(
        _driverPosition!,
        _polylinePoints[i],
        _polylinePoints[i + 1],
      );
      if (d < minDistance) minDistance = d;
    }
    return minDistance > 0.45;
  }

  @override
  void dispose() {
    _locationSub?.cancel();
    _gpsInterruptedSub?.cancel();
    _connectionSub?.cancel();
    _healthTimer?.cancel();

    final rideId = widget.rideId ?? widget.booking?.rideId;
    if (_joinedRoom && rideId != null) {
      SocketClient.instance.leaveRideRoom(rideId);
    }

    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final driver =
        widget.driverName ??
        widget.booking?.ride?.driverName ??
        'Driver details pending';
    final vehicle =
        widget.vehicleInfo ??
        (widget.booking?.ride != null
            ? '${widget.booking!.ride!.vehicle.make} ${widget.booking!.ride!.vehicle.model} \u2022 ${widget.booking!.ride!.vehicle.registrationNumber}'
            : 'Vehicle details pending');
    final rating =
        widget.driverRating ?? widget.booking?.ride?.driverRating ?? 0;

    return Scaffold(
      backgroundColor: SahyanColors.canvas,
      appBar: SahyanAppBar(
        title: 'Live Tracking',
        subtitle: _highwayCorridor,
        showBackButton: true,
        actions: [
          IconButton(
            icon: const Icon(
              Icons.shield_outlined,
              color: AppColors.primaryForest,
              size: 22,
            ),
            tooltip: 'Safety Center',
            onPressed: () => context.push('/trip-safety', extra: widget.booking),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: _buildBottomContactActionDock(driver: driver),
      ),
      body: SafeArea(
        bottom: false,
        child: Stack(
          children: [
            // Full Screen Map View
            Positioned.fill(
              child: !_hasRouteCoordinates
                  ? const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'Route coordinates unavailable. Open your booking for pickup details.',
                        ),
                      ),
                    )
                  : SahyanRouteMap(
                      origin: _origin,
                      destination: _destination,
                      polylinePoints: _polylinePoints,
                      bounds: _bounds,
                      driverPosition: _driverPosition,
                      driverHeading: _driverHeading,
                      showControls: true,
                      interactive: true,
                      vehicleTypeCode: widget.vehicleType.code,
                      followVehicle: _followVehicle,
                      onFollowToggle: (val) =>
                          setState(() => _followVehicle = val),
                      isVehicleStopped: _isVehicleHalted,
                      liveSpeedKmh: _liveSpeedKmh,
                      tiltAngle: _is3DTilt ? 42.0 : 0.0,
                    ),
            ),

            if (_isLoadingRoute)
              const Positioned(
                top: 0,
                left: 0,
                right: 0,
                child: LinearProgressIndicator(
                  minHeight: 2.5,
                  color: SahyanColors.primaryMint,
                  backgroundColor: Colors.transparent,
                ),
              ),

            // Top Floating Glass Card: Driver & Live ETA
            Positioned(
              top: 12,
              left: 14,
              right: 14,
              child: _buildFloatingGlassTopCard(
                driver: driver,
                rating: rating,
                vehicle: vehicle,
              ),
            ),

            if (_driverGpsWarning != null)
              Positioned(
                top: 136,
                left: 14,
                right: 14,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: SahyanColors.urgentCoral.withValues(alpha: 0.95),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.15),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.warning_amber_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _driverGpsWarning!,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              )
            else if (_isOffRoute)
              Positioned(
                top: 136,
                left: 14,
                right: 14,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFD97706).withValues(alpha: 0.95),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.15),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: const Row(
                    children: [
                      Icon(
                        Icons.alt_route_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
                      SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Route Deviation: Vehicle has departed from scheduled route corridor.',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              )
            else if (_isStaleGps)
              Positioned(
                top: 136,
                left: 14,
                right: 14,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.8),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.sync_problem_rounded,
                        color: Color(0xFFFBBF24),
                        size: 16,
                      ),
                      SizedBox(width: 8),
                      Text(
                        'GPS Signal Delayed \u2022 Awaiting telematics update',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

            // Map camera controls stay above the contact dock.
            Positioned(
              right: 16,
              bottom: 16,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  FloatingActionButton.small(
                    heroTag: 'tilt_btn',
                    backgroundColor: _is3DTilt
                        ? SahyanColors.primaryDark
                        : SahyanColors.surface,
                    foregroundColor: _is3DTilt
                        ? SahyanColors.primaryMint
                        : SahyanColors.primaryDark,
                    elevation: 3,
                    tooltip: _is3DTilt
                        ? 'Reset to 2D Top View'
                        : '3D Driving View (45° Tilt)',
                    onPressed: () => setState(() => _is3DTilt = !_is3DTilt),
                    child: Icon(
                      _is3DTilt
                          ? Icons.view_in_ar_rounded
                          : Icons.threed_rotation_rounded,
                      size: 20,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── Top card ─────────────────────────────────────────────────────────────

  Widget _buildFloatingGlassTopCard({
    required String driver,
    required double rating,
    required String vehicle,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: SahyanColors.surface.withValues(alpha: 0.94),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: SahyanColors.border, width: 0.8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.10),
            blurRadius: 16,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              SahyanAvatar(name: driver, radius: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      driver,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Text(
                      rating > 0
                          ? '${rating.toStringAsFixed(1)} rating'
                          : 'Not rated',
                      style: const TextStyle(
                        fontSize: 11,
                        color: SahyanColors.textMuted,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      vehicle,
                      style: const TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w500,
                        color: SahyanColors.textMuted,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              VehicleIcon.illustration(
                type: widget.vehicleType,
                width: 38,
                height: 22,
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Telemetry describes only current server updates.
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: SahyanColors.primaryDark,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildConnectionHealthDot(),
                if (_isLiveGps) ...[
                  const SizedBox(height: 4),
                  Text(
                    _isVehicleHalted
                        ? 'Vehicle stopped'
                        : '${_liveSpeedKmh.toStringAsFixed(0)} km/h · ETA unavailable',
                    style: const TextStyle(color: Colors.white, fontSize: 12),
                  ),
                  if (_hasRouteCoordinates)
                    Text(
                      '${_remainingKm.toStringAsFixed(1)} km straight-line distance to drop-off',
                      style: const TextStyle(color: Colors.white, fontSize: 11),
                    ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Status badge indicating GPS stream health and freshness.
  Widget _buildConnectionHealthDot() {
    Color color;
    String label;

    if (_isLiveGps) {
      color = const Color(0xFF10B981); // Emerald Green
      label = 'Live GPS';
    } else if (_isDegradedGps) {
      color = const Color(0xFFF59E0B); // Amber Warning
      label = 'Degraded (${_locationAgeSeconds}s ago)';
    } else if (_isStaleGps) {
      color = const Color(0xFFEF4444); // Red Stale
      label = 'Stale GPS (${_locationAgeSeconds}s ago)';
    } else {
      color = SahyanColors.textMuted;
      label = 'Waiting for driver location';
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.3,
            ),
          ),
        ),
      ],
    );
  }

  // ── Bottom dock ──────────────────────────────────────────────────────────

  Widget _buildBottomContactActionDock({required String driver}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: SahyanColors.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(22)),
        border: Border.all(color: SahyanColors.border, width: 0.8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 14,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Route timeline bar
          Row(
            children: [
              Column(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: SahyanColors.primaryDark,
                      shape: BoxShape.circle,
                    ),
                  ),
                  Container(width: 1.5, height: 18, color: SahyanColors.border),
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: SahyanColors.primaryMint,
                      shape: BoxShape.circle,
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _origin.name,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: SahyanColors.textMain,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _destination.name,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: SahyanColors.textMuted,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),

          // 4 Action Buttons: Call, Chat, Share, SOS
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => callJourneyPartner(context, ref, widget.booking),
                  icon: const Icon(Icons.phone_outlined, size: 16),
                  label: const Text('Call'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SahyanColors.primaryDark,
                    side: const BorderSide(
                      color: SahyanColors.border,
                      width: 0.8,
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: widget.booking == null ? null : () => context.push(
                    '/messages/${widget.booking?.id ?? ""}',
                  ),
                  icon: const Icon(Icons.chat_bubble_outline_rounded, size: 16),
                  label: const Text('Chat'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SahyanColors.primaryDark,
                    side: const BorderSide(
                      color: SahyanColors.border,
                      width: 0.8,
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => shareJourneyDetails(context, ref, widget.booking),
                  icon: const Icon(Icons.share_outlined, size: 16),
                  label: const Text('Share'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: SahyanColors.primaryDark,
                    side: const BorderSide(
                      color: SahyanColors.border,
                      width: 0.8,
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: () => SosActionBottomSheet.show(
                    context,
                    booking: widget.booking,
                  ),
                  icon: const Icon(
                    Icons.emergency_outlined,
                    size: 16,
                    color: Colors.white,
                  ),
                  label: const Text(
                    'SOS',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: SahyanColors.primaryDark,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    elevation: 0,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
