/**
 * Centralized Contribution Calculation Service for Sahyān.
 *
 * Replaces hardcoded platform and toll charges with transparent, deterministic,
 * segment-aware and configurable policy calculations in integer INR.
 * Backend remains the single authoritative source for all fare breakdowns.
 */

const CALCULATION_VERSION = 'v2_segment_policy';

/**
 * Haversine distance in kilometers between two lat/lng pairs.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return 0;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Compute authoritative checkout breakdown for a booking.
 *
 * @param {Object} params
 * @param {Object} params.booking - Mongoose Booking document
 * @param {Object} [params.ride] - Mongoose Ride document
 * @returns {{
 *   calculationVersion: string,
 *   baseFare: number,
 *   platformFee: number,
 *   tollSplit: number,
 *   total: number,
 *   currency: string,
 *   sharedDistanceKm: number,
 *   occupantCount: number,
 *   isEstimatedToll: boolean,
 *   assumptions: Object
 * }}
 */
function calculateBookingCheckoutBreakdown({ booking, ride }) {
  const baseFare = Math.max(0, Math.round(Number(booking?.totalContribution) || 0));
  const requestedSeats = Math.max(1, Math.round(Number(booking?.seats || booking?.requestedSeats || 1)));
  // Driver + passenger seats on this booking (or total booked seats on ride when available)
  const rideBookedSeats = Math.max(requestedSeats, Math.round(Number(ride?.bookedSeats || requestedSeats)));
  const occupantCount = Math.max(2, rideBookedSeats + 1);

  // Determine passenger-specific shared route distance in km (prefer segment pickup->drop before full ride fallback)
  let sharedDistanceKm = Number(booking?.sharedDistanceKm) || 0;
  if (
    sharedDistanceKm <= 0 &&
    booking?.pickup?.latitude != null &&
    booking?.drop?.latitude != null
  ) {
    sharedDistanceKm = haversineKm(
      Number(booking.pickup.latitude),
      Number(booking.pickup.longitude),
      Number(booking.drop.latitude),
      Number(booking.drop.longitude)
    );
  }
  if (sharedDistanceKm <= 0 && ride?.route?.distanceMeters > 0) {
    sharedDistanceKm = Number(ride.route.distanceMeters) / 1000;
  }
  sharedDistanceKm = Math.max(0, Math.round(sharedDistanceKm * 10) / 10);

  // Optional vehicle-specific fuel/energy reference estimate for transparency
  const fuelType = ride?.vehicle?.fuelType || 'petrol';
  const defaultMileage = fuelType === 'electric' ? 6.5 : fuelType === 'diesel' ? 18 : 15;
  const mileage = Number(ride?.vehicle?.mileage) > 0 ? Number(ride.vehicle.mileage) : defaultMileage;
  const fuelPrice =
    fuelType === 'electric'
      ? Number(process.env.SAHYAN_EV_RATE_INR || 10)
      : Number(process.env.SAHYAN_FUEL_PRICE_INR || 96);
  const estimatedSegmentFuelPerSeat =
    sharedDistanceKm > 0 && mileage > 0
      ? Math.round(((sharedDistanceKm / mileage) * fuelPrice) / occupantCount)
      : 0;

  // Configurable platform contribution fee (defaults to 0 for pure P2P unless configured)
  const envPlatformFee = process.env.SAHYAN_PLATFORM_FEE_INR;
  let platformFee = 0;
  if (envPlatformFee !== undefined && envPlatformFee !== '') {
    const parsed = Number(envPlatformFee);
    if (Number.isFinite(parsed) && parsed >= 0) {
      platformFee = Math.round(parsed);
    }
  } else {
    // Transparent capped 4% safety & infrastructure contribution (max INR 20)
    platformFee = baseFare > 0 ? Math.min(20, Math.round(baseFare * 0.04)) : 0;
  }

  // Toll allocation: only applied for intercity highway segments (>= 30 km) or explicit ride.estimatedToll
  let tollSplit = 0;
  let isEstimatedToll = true;

  if (ride?.tollFree === true) {
    tollSplit = 0;
    isEstimatedToll = false;
  } else if (Number(ride?.estimatedToll) > 0) {
    const perSeatToll = Math.round(Number(ride.estimatedToll) / occupantCount);
    tollSplit = Math.max(0, perSeatToll * requestedSeats);
    isEstimatedToll = true;
  } else if (sharedDistanceKm >= 30) {
    // Intercity corridor toll estimate (~INR 0.65/km split across occupants)
    const estimatedCorridorToll = Math.round(sharedDistanceKm * 0.65);
    const perSeatToll = Math.round(estimatedCorridorToll / occupantCount);
    tollSplit = Math.max(0, Math.min(120, perSeatToll * requestedSeats));
    isEstimatedToll = true;
  }

  const total = baseFare + platformFee + tollSplit;

  return {
    calculationVersion: CALCULATION_VERSION,
    baseFare,
    platformFee,
    tollSplit,
    total,
    currency: 'INR',
    sharedDistanceKm,
    occupantCount,
    isEstimatedToll,
    assumptions: {
      model: 'peer_fuel_cost_sharing',
      fuelType,
      estimatedSegmentFuelPerSeat,
      platformFeePolicy: envPlatformFee !== undefined ? 'env_configured' : 'capped_4pct_max_20',
      tollPolicy: ride?.tollFree
        ? 'toll_free_route'
        : Number(ride?.estimatedToll) > 0
        ? 'ride_estimated_toll_split'
        : sharedDistanceKm >= 30
        ? 'intercity_corridor_estimate'
        : 'intracity_zero_toll',
    },
  };
}

module.exports = {
  CALCULATION_VERSION,
  calculateBookingCheckoutBreakdown,
};
