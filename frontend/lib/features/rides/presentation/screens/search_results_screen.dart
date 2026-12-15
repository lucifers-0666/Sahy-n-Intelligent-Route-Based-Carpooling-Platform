import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' as fmap;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:latlong2/latlong.dart' as ll;
import 'package:sahyan/app/theme/app_radii.dart';
import 'package:sahyan/app/theme/app_spacing.dart';
import 'package:sahyan/app/theme/app_theme.dart';
import 'package:sahyan/app/theme/app_typography.dart';
import 'package:sahyan/core/services/route_service.dart';
import 'package:sahyan/core/widgets/sahyan_button.dart';
import 'package:sahyan/core/widgets/sahyan_empty_state.dart';
import 'package:sahyan/core/widgets/sahyan_error_state.dart';
import 'package:sahyan/core/widgets/sahyan_loading_state.dart';
import 'package:sahyan/shared/models/location_model.dart';
import 'package:sahyan/shared/widgets/full_screen_route_map_sheet.dart';
import 'package:sahyan/shared/widgets/ride_card.dart';
import 'package:sahyan/shared/widgets/sahyan_route_map.dart';
import '../rides_provider.dart';

/// Redesigned Uber-style Split-Screen Search Results screen matching the Sahyan mobility engine.
/// Upper 45% viewport embeds SayanRouteMap; lower half is an interactive DraggableScrollableSheet
/// containing filtered candidate ride cards and radar corridor expansion controls.
class SearchResultsScreen extends ConsumerStatefulWidget {
  const SearchResultsScreen({super.key});

  @override
  ConsumerState<SearchResultsScreen> createState() =>
      _SearchResultsScreenState();
}

class _SearchResultsScreenState extends ConsumerState<SearchResultsScreen> {
  String _selectedQuickFilter = 'All';
  String _selectedSort = 'Best Match';
  double _corridorRadius = 30.0;
  List<ll.LatLng> _corridorPolylinePoints = [];
  fmap.MapController? _mapController;
  final _resultsSheetController = DraggableScrollableController();
  String _lastFetchedRouteKey = '';

  @override
  void initState() {
    super.initState();
    _corridorRadius = ref.read(rideSearchQueryProvider).maxPickupDistanceKm;
  }

  @override
  void dispose() {
    _resultsSheetController.dispose();
    super.dispose();
  }

  void _fetchCorridorPolylineIfNeeded(
    LocationModel origin,
    LocationModel destination,
  ) {
    final routeKey =
        '${origin.latitude},${origin.longitude}->${destination.latitude},${destination.longitude}';
    if (_lastFetchedRouteKey == routeKey) return;
    if (origin.latitude == 0.0 && origin.longitude == 0.0) return;
    if (destination.latitude == 0.0 && destination.longitude == 0.0) return;

    _lastFetchedRouteKey = routeKey;
    _corridorPolylinePoints = [];

    RouteService.fetchRealRoadPolyline(origin: origin, destination: destination)
        .then((res) {
          if (mounted &&
              _lastFetchedRouteKey == routeKey &&
              res.points.isNotEmpty) {
            setState(() {
              _corridorPolylinePoints = res.points;
            });
          }
        })
        .catchError((_) {});
  }

  LocationModel _resolveLocation(
    LocationModel? location,
    String text,
    bool isOrigin,
  ) {
    if (location != null &&
        location.name == text &&
        (location.latitude != 0 || location.longitude != 0)) {
      return location;
    }
    return LocationModel.fromCoordinates(
      name: text.isEmpty ? (isOrigin ? 'Any pickup' : 'Any destination') : text,
      latitude: 0,
      longitude: 0,
    );
  }

  Widget _buildMapActionButton({
    required IconData icon,
    required String tooltip,
    required VoidCallback onTap,
  }) {
    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;
    return Material(
      color: tokens.card,
      shape: const CircleBorder(),
      elevation: 2,
      shadowColor: Colors.black.withValues(alpha: 0.2),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Tooltip(
          message: tooltip,
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Icon(icon, size: 20, color: primaryAccent),
          ),
        ),
      ),
    );
  }

  Widget _buildDragHandle() {
    final tokens = context.sahyanTokens;
    return Center(
      child: Container(
        width: 44,
        height: 4.5,
        margin: const EdgeInsets.only(top: 8, bottom: 8),
        decoration: BoxDecoration(
          color: tokens.border,
          borderRadius: BorderRadius.circular(2.5),
        ),
      ),
    );
  }

  Widget _buildRouteSummaryBar(
    LocationModel origin,
    LocationModel destination,
    RideSearchQuery query,
  ) {
    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Row(
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              color: primaryAccent,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              '${origin.city.isNotEmpty ? origin.city : origin.name} \u2794 ${destination.city.isNotEmpty ? destination.city : destination.name} \u2022 ${query.seats} Seat${query.seats > 1 ? 's' : ''}',
              style: AppTypography.cardTitle.copyWith(
                fontWeight: FontWeight.w700,
                fontSize: 14,
                color: tokens.ink,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickFilterChips() {
    final tokens = context.sahyanTokens;
    final isDark = context.isDark;
    final primaryAccent = isDark ? tokens.mint : tokens.brand;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Row(
        children: ['All', 'Earliest', 'Lowest Fare', 'AC', 'Verified Driver']
            .map((filterLabel) {
              final isSelected = _selectedQuickFilter == filterLabel;
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(filterLabel),
                  selected: isSelected,
                  selectedColor: primaryAccent,
                  backgroundColor: tokens.card,
                  labelStyle: AppTypography.caption.copyWith(
                    color: isSelected
                        ? (isDark ? AppColors.ink : AppColors.white)
                        : tokens.ink,
                    fontWeight: isSelected ? FontWeight.w700 : FontWeight.w600,
                  ),
                  side: BorderSide(
                    color: isSelected ? primaryAccent : tokens.border,
                    width: 0.8,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppRadii.full),
                  ),
                  onSelected: (_) {
                    setState(() => _selectedQuickFilter = filterLabel);
                  },
                ),
              );
            })
            .toList(),
      ),
    );
  }

  Widget _buildRadarCorridorSliderCard(RideSearchQuery query) {
    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: tokens.canvas,
        borderRadius: BorderRadius.circular(AppRadii.card),
        border: Border.all(color: tokens.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.radar_rounded, color: primaryAccent, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Radar Corridor Radius: ${_corridorRadius.toInt()} km',
                  style: AppTypography.cardTitle.copyWith(
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                    color: tokens.ink,
                  ),
                ),
              ),
              InkWell(
                onTap: () {
                  final next = (_corridorRadius + 20.0).clamp(10.0, 100.0);
                  setState(() => _corridorRadius = next);
                  ref.read(rideSearchQueryProvider.notifier).state = query
                      .copyWith(
                        maxPickupDistanceKm: next,
                        maxDropDistanceKm: next,
                      );
                },
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: tokens.surfaceHigh,
                    borderRadius: BorderRadius.circular(AppRadii.full),
                  ),
                  child: Text(
                    '+20 km Expansion',
                    style: AppTypography.caption.copyWith(
                      color: primaryAccent,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          SliderTheme(
            data: SliderTheme.of(context).copyWith(
              activeTrackColor: primaryAccent,
              thumbColor: primaryAccent,
              inactiveTrackColor: tokens.border,
              overlayColor: primaryAccent.withValues(alpha: 0.15),
            ),
            child: Slider(
              value: _corridorRadius.clamp(10.0, 100.0),
              min: 10.0,
              max: 100.0,
              divisions: 9,
              label: '${_corridorRadius.toInt()} km',
              onChanged: (val) {
                setState(() => _corridorRadius = val);
              },
              onChangeEnd: (val) {
                ref.read(rideSearchQueryProvider.notifier).state = query
                    .copyWith(maxPickupDistanceKm: val, maxDropDistanceKm: val);
              },
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '10 km (Exact)',
                style: AppTypography.caption.copyWith(color: tokens.muted),
              ),
              Text(
                '100 km (Wide Corridor)',
                style: AppTypography.caption.copyWith(color: tokens.muted),
              ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final query = ref.watch(rideSearchQueryProvider);
    ref.listen<RideSearchQuery>(rideSearchQueryProvider, (previous, next) {
      if (previous?.maxPickupDistanceKm != next.maxPickupDistanceKm) {
        setState(() => _corridorRadius = next.maxPickupDistanceKm);
      }
    });
    final searchResultsAsync = ref.watch(searchRidesProvider);
    final formattedDate = DateFormat('dd MMM yyyy').format(query.date);

    final hasCustomFilters =
        query.maxPickupDistanceKm != 30.0 ||
        query.timeWindowHours != 4 ||
        query.seats != 1;

    final effectiveOrigin = _resolveLocation(
      query.originLocation,
      query.origin,
      true,
    );
    final effectiveDestination = _resolveLocation(
      query.destinationLocation,
      query.destination,
      false,
    );

    final tokens = context.sahyanTokens;
    final primaryAccent = context.isDark ? tokens.mint : tokens.brand;

    return Scaffold(
      backgroundColor: tokens.canvas,
      appBar: AppBar(
        backgroundColor: tokens.canvas,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new, size: 20, color: tokens.ink),
          onPressed: () {
            if (context.canPop()) {
              context.pop();
            } else {
              context.go('/home');
            }
          },
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Flexible(
                  child: Text(
                    effectiveOrigin.name,
                    style: AppTypography.sectionHeader.copyWith(
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                      color: tokens.ink,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Icon(
                    Icons.arrow_forward_rounded,
                    size: 14,
                    color: primaryAccent,
                  ),
                ),
                Flexible(
                  child: Text(
                    effectiveDestination.name,
                    style: AppTypography.sectionHeader.copyWith(
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                      color: tokens.ink,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 2),
            Text(
              '$formattedDate • ${query.seats} Seat${query.seats > 1 ? 's' : ''}',
              style: AppTypography.caption.copyWith(
                color: tokens.muted,
                fontWeight: FontWeight.w500,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: [
                Material(
                  color: hasCustomFilters ? tokens.surfaceHigh : tokens.card,
                  shape: const CircleBorder(),
                  elevation: 0.5,
                  child: IconButton(
                    icon: Icon(
                      Icons.tune_rounded,
                      color: primaryAccent,
                      size: 20,
                    ),
                    tooltip: 'Filter Search',
                    onPressed: () {
                      showModalBottomSheet(
                        context: context,
                        isScrollControlled: true,
                        backgroundColor: tokens.card,
                        shape: const RoundedRectangleBorder(
                          borderRadius: BorderRadius.vertical(
                            top: Radius.circular(AppRadii.lg),
                          ),
                        ),
                        builder: (ctx) => const SearchFiltersBottomSheet(),
                      );
                    },
                  ),
                ),
                if (hasCustomFilters)
                  Positioned(
                    top: 6,
                    right: 6,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: AppColors.deepEmerald,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
      body: searchResultsAsync.when(
        data: (results) {
          List<ll.LatLng> polylinePoints = const [];
          List<LocationModel> stopovers = const [];
          if (results.isNotEmpty) {
            final firstRide = results.first.ride;
            stopovers = firstRide.stopovers;
            final encoded = firstRide.route?.encodedPolyline;
            if (encoded != null && encoded.isNotEmpty) {
              polylinePoints = RouteService.decodePolyline(
                encoded,
              ).map((p) => ll.LatLng(p.latitude, p.longitude)).toList();
            }
          }
          if (polylinePoints.isEmpty) {
            final routeKey =
                '${effectiveOrigin.latitude},${effectiveOrigin.longitude}->${effectiveDestination.latitude},${effectiveDestination.longitude}';
            if (_lastFetchedRouteKey == routeKey &&
                _corridorPolylinePoints.isNotEmpty) {
              polylinePoints = _corridorPolylinePoints;
            } else {
              _fetchCorridorPolylineIfNeeded(
                effectiveOrigin,
                effectiveDestination,
              );
              polylinePoints = const [];
            }
          }

          final filteredResults = results.where((r) {
            if (_selectedQuickFilter == 'Earliest' ||
                _selectedQuickFilter == 'Lowest Fare') {
              return true;
            }
            if (_selectedQuickFilter == 'AC') {
              return r.ride.amenities.contains('AC');
            }
            if (_selectedQuickFilter == 'Verified Driver') {
              return r.ride.isDriverVerified;
            }
            if (_selectedQuickFilter == 'Direct Only') {
              return r.pickupDistanceKm <= 2.0;
            }
            if (_selectedQuickFilter == 'High Match') {
              return (r.match?.score ?? 0) >= 80;
            }
            if (_selectedQuickFilter == 'Under \u20B9350') {
              return r.ride.contributionPerSeat <= 350;
            }
            return true;
          }).toList();

          filteredResults.sort((a, b) {
            if (_selectedQuickFilter == 'Earliest' ||
                _selectedSort == 'Earliest Departure') {
              return a.ride.dateTime.compareTo(b.ride.dateTime);
            }
            if (_selectedQuickFilter == 'Lowest Fare' ||
                _selectedSort == 'Lowest Price') {
              return a.ride.contributionPerSeat.compareTo(
                b.ride.contributionPerSeat,
              );
            }
            final scoreA =
                a.match?.score ?? (100 - (a.pickupDistanceKm * 10).toInt());
            final scoreB =
                b.match?.score ?? (100 - (b.pickupDistanceKm * 10).toInt());
            return scoreB.compareTo(scoreA);
          });

          final hasUsableRoute =
              !(effectiveOrigin.latitude == 0 &&
                  effectiveOrigin.longitude == 0) &&
              !(effectiveDestination.latitude == 0 &&
                  effectiveDestination.longitude == 0);

          if (!hasUsableRoute) {
            return Column(
              children: [
                Container(
                  margin: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: tokens.surfaceHigh,
                    borderRadius: BorderRadius.circular(AppRadii.card),
                    border: Border.all(color: tokens.border),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        Icons.alt_route_rounded,
                        color: primaryAccent,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Showing all planned rides. Pick origin and destination to preview the route map.',
                          style: AppTypography.caption.copyWith(
                            color: tokens.ink,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                _buildQuickFilterChips(),
                Expanded(
                  child: results.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
                          children: [
                            SahyanEmptyState(
                              icon: Icons.directions_car_outlined,
                              title: 'No Planned Rides Found',
                              description:
                                  'No drivers are scheduled within +/-${query.timeWindowHours}h and ${query.maxPickupDistanceKm.toInt()}km radius.',
                              actionText: 'Broaden Search (50 km)',
                              onAction: () {
                                ref
                                    .read(rideSearchQueryProvider.notifier)
                                    .state = query.copyWith(
                                  maxPickupDistanceKm: 50.0,
                                  maxDropDistanceKm: 50.0,
                                  timeWindowHours: 12,
                                );
                              },
                            ),
                            const SizedBox(height: 16),
                            _buildRadarCorridorSliderCard(query),
                          ],
                        )
                      : RefreshIndicator(
                          color: primaryAccent,
                          onRefresh: () async {
                            ref.invalidate(searchRidesProvider);
                            await ref.read(searchRidesProvider.future);
                          },
                          child: ListView.builder(
                            padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                            itemCount: filteredResults.length,
                            itemBuilder: (context, index) => Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: RideCard(
                                ride: filteredResults[index].ride,
                                searchResult: filteredResults[index],
                                onTap: () => context.push(
                                  '/rides/${filteredResults[index].ride.id}',
                                  extra: filteredResults[index],
                                ),
                              ),
                            ),
                          ),
                        ),
                ),
              ],
            );
          }

          return LayoutBuilder(
            builder: (context, constraints) => AnimatedBuilder(
              animation: _resultsSheetController,
              builder: (context, _) {
                final sheetSize = _resultsSheetController.isAttached
                    ? _resultsSheetController.size
                    : 0.55;
                return Stack(
                  children: [
                    // Top Interactive Map (Upper 45-48% Viewport)
                    Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: constraints.maxHeight * (1 - sheetSize),
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: SayanRouteMap(
                              onMapCreated: (controller) => _mapController =
                                  controller as fmap.MapController,
                              origin: effectiveOrigin,
                              destination: effectiveDestination,
                              polylinePoints: polylinePoints,
                              stopovers: stopovers,
                              interactive: true,
                              showControls: false,
                              vehicleTypeCode: results.isNotEmpty
                                  ? results.first.ride.vehicle.vehicleType
                                  : null,
                            ),
                          ),
                          Positioned(
                            right: 14,
                            top: 14,
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                _buildMapActionButton(
                                  icon: Icons.open_in_full_rounded,
                                  tooltip: 'Expand 3D Map',
                                  onTap: () {
                                    FullScreenRouteMapSheet.show(
                                      context: context,
                                      origin: effectiveOrigin,
                                      destination: effectiveDestination,
                                      polylinePoints: polylinePoints,
                                      stopovers: stopovers,
                                      routeTitle:
                                          '${effectiveOrigin.name} \u2794 ${effectiveDestination.name}',
                                      distanceKm: results.isNotEmpty
                                          ? results
                                                    .first
                                                    .ride
                                                    .route
                                                    ?.distanceKm ??
                                                0
                                          : 0,
                                    );
                                  },
                                ),
                                const SizedBox(height: 8),
                                _buildMapActionButton(
                                  icon: Icons.my_location_rounded,
                                  tooltip: 'Show pickup location',
                                  onTap: () {
                                    _mapController?.move(
                                      ll.LatLng(
                                        effectiveOrigin.latitude,
                                        effectiveOrigin.longitude,
                                      ),
                                      13,
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                    // Draggable Bottom Sheet
                    DraggableScrollableSheet(
                      controller: _resultsSheetController,
                      initialChildSize: 0.55,
                      minChildSize: 0.30,
                      maxChildSize: 0.92,
                      builder: (context, scrollController) {
                        return Container(
                          decoration: BoxDecoration(
                            color: tokens.card,
                            borderRadius: const BorderRadius.vertical(
                              top: Radius.circular(22),
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.12),
                                blurRadius: 16,
                                offset: const Offset(0, -3),
                              ),
                            ],
                          ),
                          child: results.isEmpty
                              ? ListView(
                                  controller: scrollController,
                                  padding: const EdgeInsets.only(
                                    left: 16,
                                    right: 16,
                                    top: 8,
                                    bottom: 120,
                                  ),
                                  children: [
                                    _buildDragHandle(),
                                    _buildRouteSummaryBar(
                                      effectiveOrigin,
                                      effectiveDestination,
                                      query,
                                    ),
                                    _buildQuickFilterChips(),
                                    const SizedBox(height: 12),
                                    SahyanEmptyState(
                                      icon: Icons.directions_car_outlined,
                                      title: 'No Planned Rides Found',
                                      description:
                                          'No drivers are scheduled between ${effectiveOrigin.name} and ${effectiveDestination.name} within +/-${query.timeWindowHours}h and ${query.maxPickupDistanceKm.toInt()}km radius.',
                                      actionText: 'Broaden Search (50 km)',
                                      onAction: () {
                                        ref
                                            .read(
                                              rideSearchQueryProvider.notifier,
                                            )
                                            .state = query.copyWith(
                                          maxPickupDistanceKm: 50.0,
                                          maxDropDistanceKm: 50.0,
                                          timeWindowHours: 12,
                                        );
                                      },
                                    ),
                                    const SizedBox(height: 16),
                                    _buildRadarCorridorSliderCard(query),
                                    const SizedBox(height: 12),
                                    SahyanButton(
                                      text: 'Post Wanted Ride',
                                      variant: SahyanButtonVariant.outline,
                                      icon: Icons.add_road_rounded,
                                      onPressed: () {
                                        context.push('/offer-ride');
                                      },
                                    ),
                                    const SizedBox(height: 8),
                                    Center(
                                      child: TextButton(
                                        onPressed: () {
                                          if (context.canPop()) {
                                            context.pop();
                                          } else {
                                            context.go('/home');
                                          }
                                        },
                                        child: Text(
                                          'Change Route or Date',
                                          style: AppTypography.bodyMedium
                                              .copyWith(
                                                color: AppColors.deepEmerald,
                                                fontWeight: FontWeight.w700,
                                              ),
                                        ),
                                      ),
                                    ),
                                  ],
                                )
                              : RefreshIndicator(
                                  color: AppColors.deepEmerald,
                                  onRefresh: () async {
                                    ref.invalidate(searchRidesProvider);
                                    await ref.read(searchRidesProvider.future);
                                  },
                                  child: ListView.builder(
                                    controller: scrollController,
                                    physics:
                                        const AlwaysScrollableScrollPhysics(
                                          parent: BouncingScrollPhysics(),
                                        ),
                                    padding: const EdgeInsets.only(
                                      left: 16,
                                      right: 16,
                                      top: 8,
                                      bottom: 120,
                                    ),
                                    itemCount: filteredResults.isEmpty
                                        ? 2
                                        : filteredResults.length + 1,
                                    itemBuilder: (context, index) {
                                      if (index == 0) {
                                        return Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            _buildDragHandle(),
                                            _buildRouteSummaryBar(
                                              effectiveOrigin,
                                              effectiveDestination,
                                              query,
                                            ),
                                            _buildQuickFilterChips(),
                                            const SizedBox(
                                              height: AppSpacing.xs,
                                            ),
                                            Padding(
                                              padding: const EdgeInsets.only(
                                                bottom: AppSpacing.sm,
                                              ),
                                              child: Row(
                                                mainAxisAlignment:
                                                    MainAxisAlignment
                                                        .spaceBetween,
                                                children: [
                                                  Text(
                                                    '${filteredResults.length} available ride${filteredResults.length == 1 ? '' : 's'}',
                                                    style: AppTypography.caption
                                                        .copyWith(
                                                          color: AppColors
                                                              .mutedText,
                                                          fontWeight:
                                                              FontWeight.w600,
                                                        ),
                                                  ),
                                                  PopupMenuButton<String>(
                                                    initialValue: _selectedSort,
                                                    tooltip: 'Sort Rides',
                                                    onSelected: (val) {
                                                      setState(
                                                        () =>
                                                            _selectedSort = val,
                                                      );
                                                    },
                                                    child: Row(
                                                      mainAxisSize:
                                                          MainAxisSize.min,
                                                      children: [
                                                        const Icon(
                                                          Icons.sort_rounded,
                                                          size: 14,
                                                          color: AppColors
                                                              .deepEmerald,
                                                        ),
                                                        const SizedBox(
                                                          width: 4,
                                                        ),
                                                        Text(
                                                          _selectedSort,
                                                          style: AppTypography
                                                              .caption
                                                              .copyWith(
                                                                color: AppColors
                                                                    .deepEmerald,
                                                                fontWeight:
                                                                    FontWeight
                                                                        .w700,
                                                              ),
                                                        ),
                                                        const Icon(
                                                          Icons.arrow_drop_down,
                                                          size: 16,
                                                          color: AppColors
                                                              .deepEmerald,
                                                        ),
                                                      ],
                                                    ),
                                                    itemBuilder: (ctx) => const [
                                                      PopupMenuItem(
                                                        value: 'Best Match',
                                                        child: Text(
                                                          'Best Match (Recommended)',
                                                        ),
                                                      ),
                                                      PopupMenuItem(
                                                        value:
                                                            'Earliest Departure',
                                                        child: Text(
                                                          'Earliest Departure',
                                                        ),
                                                      ),
                                                      PopupMenuItem(
                                                        value: 'Lowest Price',
                                                        child: Text(
                                                          'Lowest Price',
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        );
                                      }

                                      if (filteredResults.isEmpty) {
                                        return Container(
                                          margin: const EdgeInsets.only(
                                            top: AppSpacing.lg,
                                          ),
                                          padding: const EdgeInsets.all(
                                            AppSpacing.lg,
                                          ),
                                          decoration: BoxDecoration(
                                            color: AppColors.white,
                                            borderRadius: BorderRadius.circular(
                                              AppRadii.card,
                                            ),
                                            border: Border.all(
                                              color: AppColors.border,
                                            ),
                                          ),
                                          child: Column(
                                            children: [
                                              const Icon(
                                                Icons.filter_list_off_rounded,
                                                size: 36,
                                                color: AppColors.mutedText,
                                              ),
                                              const SizedBox(
                                                height: AppSpacing.sm,
                                              ),
                                              Text(
                                                'No rides match "$_selectedQuickFilter"',
                                                style: AppTypography.bodyLarge
                                                    .copyWith(
                                                      fontWeight:
                                                          FontWeight.w700,
                                                      color:
                                                          AppColors.primaryText,
                                                    ),
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                'Try clearing the quick filter to see all ${results.length} scheduled rides.',
                                                style: AppTypography.caption
                                                    .copyWith(
                                                      color:
                                                          AppColors.mutedText,
                                                    ),
                                                textAlign: TextAlign.center,
                                              ),
                                              const SizedBox(
                                                height: AppSpacing.md,
                                              ),
                                              TextButton(
                                                onPressed: () {
                                                  setState(
                                                    () => _selectedQuickFilter =
                                                        'All',
                                                  );
                                                },
                                                child: Text(
                                                  'Show All ${results.length} Rides',
                                                  style: AppTypography
                                                      .bodyMedium
                                                      .copyWith(
                                                        color: AppColors
                                                            .deepEmerald,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                      ),
                                                ),
                                              ),
                                            ],
                                          ),
                                        );
                                      }

                                      final result = filteredResults[index - 1];
                                      return RideCard(
                                        ride: result.ride,
                                        searchResult: result,
                                        showRequestSeatButton: true,
                                        onTap: () {
                                          ref
                                              .read(
                                                selectedRideProvider.notifier,
                                              )
                                              .state = result
                                              .ride;
                                          ref
                                                  .read(
                                                    selectedSearchResultProvider
                                                        .notifier,
                                                  )
                                                  .state =
                                              result;
                                          context.push('/ride-details');
                                        },
                                      );
                                    },
                                  ),
                                ),
                        );
                      },
                    ),
                  ],
                );
              },
            ),
          );
        },
        loading: () => const SahyanLoadingState(
          message: 'Finding matching rides along your corridor...',
        ),
        error: (err, stack) => SahyanErrorState(
          title: 'Unable to load rides',
          message:
              'Please verify network connectivity and ensure the backend service is running.',
          retryLabel: 'Retry Search',
          onRetry: () => ref.invalidate(searchRidesProvider),
        ),
      ),
    );
  }
}

/// Filter bottom sheet matching Stitch Filter Rides specifications.
class SearchFiltersBottomSheet extends ConsumerStatefulWidget {
  const SearchFiltersBottomSheet({super.key});

  @override
  ConsumerState<SearchFiltersBottomSheet> createState() =>
      _SearchFiltersBottomSheetState();
}

class _SearchFiltersBottomSheetState
    extends ConsumerState<SearchFiltersBottomSheet> {
  late double _selectedPickupDist;
  late int _selectedWindow;
  late int _selectedSeats;

  @override
  void initState() {
    super.initState();
    final currentQuery = ref.read(rideSearchQueryProvider);
    _selectedPickupDist = currentQuery.maxPickupDistanceKm;
    _selectedWindow = currentQuery.timeWindowHours;
    _selectedSeats = currentQuery.seats;
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.85,
        ),
        child: Padding(
          padding: EdgeInsets.only(
            left: AppSpacing.containerMargin,
            right: AppSpacing.containerMargin,
            top: AppSpacing.md,
            bottom: MediaQuery.of(context).viewInsets.bottom + AppSpacing.base,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 38,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.border,
                      borderRadius: BorderRadius.circular(AppRadii.full),
                    ),
                  ),
                ),
                const SizedBox(height: AppSpacing.md),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Search Filters',
                        style: AppTypography.sectionHeader.copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 18,
                          color: AppColors.primaryText,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    IconButton(
                      icon: const Icon(
                        Icons.close,
                        size: 20,
                        color: AppColors.primaryText,
                      ),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ],
                ),
                const SizedBox(height: AppSpacing.base),

                // Pickup Search Radius
                Text(
                  'Pickup Deviation Radius',
                  style: AppTypography.fieldLabel.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryText,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [15.0, 30.0, 50.0].map((dist) {
                    final isSelected = _selectedPickupDist == dist;
                    return ChoiceChip(
                      label: Text(
                        '${dist.toInt()} km',
                        style: AppTypography.caption.copyWith(
                          color: isSelected
                              ? AppColors.white
                              : AppColors.primaryText,
                          fontWeight: isSelected
                              ? FontWeight.w700
                              : FontWeight.w500,
                        ),
                      ),
                      selected: isSelected,
                      selectedColor: AppColors.deepEmerald,
                      backgroundColor: AppColors.lightSurface,
                      side: BorderSide(
                        color: isSelected
                            ? AppColors.deepEmerald
                            : AppColors.border,
                      ),
                      onSelected: (val) {
                        if (val) {
                          setState(() => _selectedPickupDist = dist);
                        }
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: AppSpacing.lg),

                // Time Window
                Text(
                  'Departure Time Window',
                  style: AppTypography.fieldLabel.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryText,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [2, 4, 8].map((hours) {
                    final isSelected = _selectedWindow == hours;
                    return ChoiceChip(
                      label: Text(
                        '+/- $hours hrs',
                        style: AppTypography.caption.copyWith(
                          color: isSelected
                              ? AppColors.white
                              : AppColors.primaryText,
                          fontWeight: isSelected
                              ? FontWeight.w700
                              : FontWeight.w500,
                        ),
                      ),
                      selected: isSelected,
                      selectedColor: AppColors.deepEmerald,
                      backgroundColor: AppColors.lightSurface,
                      side: BorderSide(
                        color: isSelected
                            ? AppColors.deepEmerald
                            : AppColors.border,
                      ),
                      onSelected: (val) {
                        if (val) {
                          setState(() => _selectedWindow = hours);
                        }
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: AppSpacing.lg),

                // Passenger Count
                Text(
                  'Seats Required',
                  style: AppTypography.fieldLabel.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryText,
                  ),
                ),
                const SizedBox(height: AppSpacing.sm),
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [1, 2, 3, 4].map((s) {
                    final isSelected = _selectedSeats == s;
                    return ChoiceChip(
                      label: Text(
                        '$s Seat${s > 1 ? 's' : ''}',
                        style: AppTypography.caption.copyWith(
                          color: isSelected
                              ? AppColors.white
                              : AppColors.primaryText,
                          fontWeight: isSelected
                              ? FontWeight.w700
                              : FontWeight.w500,
                        ),
                      ),
                      selected: isSelected,
                      selectedColor: AppColors.deepEmerald,
                      backgroundColor: AppColors.lightSurface,
                      side: BorderSide(
                        color: isSelected
                            ? AppColors.deepEmerald
                            : AppColors.border,
                      ),
                      onSelected: (val) {
                        if (val) {
                          setState(() => _selectedSeats = s);
                        }
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: AppSpacing.xl),

                SahyanButton(
                  text: 'Apply Filters',
                  size: SahyanButtonSize.regular,
                  onPressed: () {
                    final currentQuery = ref.read(rideSearchQueryProvider);
                    ref
                        .read(rideSearchQueryProvider.notifier)
                        .state = currentQuery.copyWith(
                      maxPickupDistanceKm: _selectedPickupDist,
                      timeWindowHours: _selectedWindow,
                      seats: _selectedSeats,
                    );
                    Navigator.of(context).pop();
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
