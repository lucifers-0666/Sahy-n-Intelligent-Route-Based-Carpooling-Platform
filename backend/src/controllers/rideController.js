const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Booking = require('../models/Booking');
const PaymentTransaction = require('../models/PaymentTransaction');
const PlatformConfig = require('../models/PlatformConfig');
const OsrmRouteProvider = require('../services/location/providers/osrmRouteProvider');
const osrmRouteProvider = new OsrmRouteProvider();
const routeCalculationService = require('../services/routeCalculationService');
const nominatimService = require('../services/location/nominatimService');
const routeMatchService = require('../services/routeMatchService');
const { decodePolyline, generateFallbackRoute } = require('../utils/polylineUtils');

/**
 * Validate geographic coordinate pair
 */
function isValidCoordinate(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * @desc    Create / Offer a new ride
 * @route   POST /api/v1/rides
 * @access  Private (Authenticated Driver)
 */
const createRide = async (req, res, next) => {
  try {
    const {
      vehicleId,
      origin,
      destination,
      route,
      departureTime,
      estimatedArrivalTime,
      availableSeats,
      contributionPerSeat,
      pickupPolicy,
      amenities,
      notes,
    } = req.body;

    // 1. Field presence validation
    if (!vehicleId) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle ID is required.',
      });
    }

    if (!origin || typeof origin !== 'object' || !origin.name) {
      return res.status(400).json({
        success: false,
        message: 'Valid origin with name and coordinates is required.',
      });
    }

    if (!destination || typeof destination !== 'object' || !destination.name) {
      return res.status(400).json({
        success: false,
        message: 'Valid destination with name and coordinates is required.',
      });
    }

    // 2. Coordinate validation
    const originLat = Number(origin.latitude);
    const originLng = Number(origin.longitude);
    const destLat = Number(destination.latitude);
    const destLng = Number(destination.longitude);

    if (!isValidCoordinate(originLat, originLng)) {
      return res.status(400).json({
        success: false,
        message: 'Origin coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
      });
    }

    if (!isValidCoordinate(destLat, destLng)) {
      return res.status(400).json({
        success: false,
        message: 'Destination coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
      });
    }

    // 3. Ensure origin and destination are distinct
    const distSq = Math.pow(originLat - destLat, 2) + Math.pow(originLng - destLng, 2);
    if (distSq < 0.000001) {
      return res.status(400).json({
        success: false,
        message: 'Origin and destination locations must not be identical.',
      });
    }

    // 4. Route information validation
    if (!route || typeof route !== 'object' || !route.encodedPolyline) {
      return res.status(400).json({
        success: false,
        message: 'Valid route information with encoded polyline, distance, and duration is required.',
      });
    }

    const distanceMeters = Number(route.distanceMeters);
    const durationSeconds = Number(route.durationSeconds);
    if (isNaN(distanceMeters) || distanceMeters <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Route distance in meters must be a positive number.',
      });
    }
    if (isNaN(durationSeconds) || durationSeconds <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Route duration in seconds must be a positive number.',
      });
    }

    // 5. Date & Time validation
    const depTime = new Date(departureTime);
    if (isNaN(depTime.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Departure time must be a valid date.',
      });
    }

    // Ensure departure time is not significantly in the past (allow 5-minute clock drift)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    if (depTime < fiveMinutesAgo) {
      return res.status(400).json({
        success: false,
        message: 'Departure time cannot be in the past.',
      });
    }

    let arrTime;
    if (estimatedArrivalTime) {
      arrTime = new Date(estimatedArrivalTime);
      if (isNaN(arrTime.getTime()) || arrTime <= depTime) {
        return res.status(400).json({
          success: false,
          message: 'Estimated arrival time must be after departure time.',
        });
      }
    } else {
      // Auto-compute from route duration if not explicitly supplied
      arrTime = new Date(depTime.getTime() + durationSeconds * 1000);
    }

    // 6. Driver capability and approval verification
    const driverUser = await User.findById(req.user._id);
    if (!driverUser || !driverUser.capabilities?.canDrive || driverUser.driverProfile?.onboardingStatus !== 'approved') {
      return res.status(403).json({
        success: false,
        message: 'Driver privileges required. You must have an approved driver application to offer a ride.',
      });
    }

    if (driverUser.driverProfile?.licenseExpiryDate && new Date(driverUser.driverProfile.licenseExpiryDate) < new Date()) {
      return res.status(403).json({
        success: false,
        message: 'Your driving license has expired. Please upload valid renewal documentation.',
      });
    }

    // 7. Vehicle existence and ownership authorization
    if (!mongoose.Types.ObjectId.isValid(vehicleId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vehicle ID format.',
      });
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: 'Vehicle not found.',
      });
    }

    if (vehicle.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not own this vehicle.',
      });
    }

    if (vehicle.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Selected vehicle is not active for rides.',
      });
    }

    // 7b. Enforce persistent PlatformConfig policies
    const platformConfig = await PlatformConfig.getGlobal();
    if (platformConfig.maintenanceMode) {
      return res.status(503).json({
        success: false,
        message: platformConfig.maintenanceMessage || 'Platform is currently in maintenance mode. New ride publication is temporarily paused.',
      });
    }

    // 7c. Seats, distance, and contribution validation against PlatformConfig
    const parsedAvailableSeats = Number(availableSeats);
    if (!Number.isInteger(parsedAvailableSeats) || parsedAvailableSeats < 1) {
      return res.status(400).json({
        success: false,
        message: 'Available seats must be a positive integer of at least 1.',
      });
    }

    if (parsedAvailableSeats > vehicle.seatCapacity) {
      return res.status(400).json({
        success: false,
        message: `Available seats (${parsedAvailableSeats}) cannot exceed vehicle capacity (${vehicle.seatCapacity}).`,
      });
    }

    if (parsedAvailableSeats > platformConfig.maxSeatsPerRide) {
      return res.status(400).json({
        success: false,
        message: `Available seats (${parsedAvailableSeats}) exceed platform maximum (${platformConfig.maxSeatsPerRide}).`,
      });
    }

    const distanceKm = distanceMeters / 1000;
    if (distanceKm > platformConfig.maxRideDistanceKm) {
      return res.status(400).json({
        success: false,
        message: `Ride distance (${Math.round(distanceKm)} km) exceeds platform maximum (${platformConfig.maxRideDistanceKm} km).`,
      });
    }

    const parsedContribution = Number(contributionPerSeat);
    if (isNaN(parsedContribution) || parsedContribution < 0) {
      return res.status(400).json({
        success: false,
        message: 'Contribution per seat must be a non-negative number.',
      });
    }

    if (parsedContribution > platformConfig.maxContributionPerSeat) {
      return res.status(400).json({
        success: false,
        message: `Contribution per seat (₹${parsedContribution}) exceeds platform maximum (₹${platformConfig.maxContributionPerSeat}).`,
      });
    }

    // 8. Prepare GeoJSON representations
    const originLocation = {
      name: String(origin.name).trim(),
      latitude: originLat,
      longitude: originLng,
      placeId: origin.placeId || null,
      point: {
        type: 'Point',
        coordinates: [originLng, originLat],
      },
    };

    const destLocation = {
      name: String(destination.name).trim(),
      latitude: destLat,
      longitude: destLng,
      placeId: destination.placeId || null,
      point: {
        type: 'Point',
        coordinates: [destLng, destLat],
      },
    };

    const routeData = {
      encodedPolyline: String(route.encodedPolyline).trim(),
      distanceMeters,
      durationSeconds,
    };

    // 9. Construct and save the ride
    const ride = new Ride({
      driver: req.user._id,
      vehicle: vehicle._id,
      origin: originLocation,
      destination: destLocation,
      route: routeData,
      departureTime: depTime,
      estimatedArrivalTime: arrTime,
      availableSeats: parsedAvailableSeats,
      totalSeats: vehicle.seatCapacity,
      bookedSeats: 0,
      contributionPerSeat: parsedContribution,
      pickupPolicy: pickupPolicy === 'exact' ? 'exact' : 'nearby',
      amenities: Array.isArray(amenities) ? amenities : [],
      notes: notes ? String(notes).trim() : '',
      cancellationPolicy: req.body.cancellationPolicy || {
        policyType: 'moderate',
        description: 'Free cancellation up to 2 hours before scheduled departure.',
      },
      allowedPaymentMethods: Array.isArray(req.body.allowedPaymentMethods) && req.body.allowedPaymentMethods.length > 0
        ? req.body.allowedPaymentMethods
        : ['cash', 'upi', 'card', 'netbanking', 'sandbox'],
      status: 'scheduled',
    });

    await ride.save();

    // Populate driver and vehicle details before responding
    await ride.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(201).json({
      success: true,
      message: 'Ride offered successfully.',
      data: {
        ride,
      },
      ride,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all public / upcoming rides with filters and pagination
 * @route   GET /api/rides or /api/v1/rides
 * @access  Public / Optional Auth
 */
const getRides = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    } else {
      filter.status = 'scheduled';
      filter.availableSeats = { $gt: 0 };
      filter.departureTime = { $gte: new Date(Date.now() - 15 * 60 * 1000) };
    }

    if (req.query.minSeats) {
      const seats = parseInt(req.query.minSeats, 10);
      if (!isNaN(seats) && seats > 0) {
        filter.availableSeats = { $gte: seats };
      }
    }

    if (req.query.departureDate) {
      const startOfDay = new Date(req.query.departureDate);
      if (!isNaN(startOfDay.getTime())) {
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(startOfDay);
        endOfDay.setHours(23, 59, 59, 999);
        filter.departureTime = { $gte: startOfDay, $lte: endOfDay };
      }
    }

    const totalResults = await Ride.countDocuments(filter);
    const totalPages = Math.ceil(totalResults / limit) || 1;

    const rides = await Ride.find(filter)
      .populate('vehicle')
      .populate('driver', 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified')
      .sort({ departureTime: 1 })
      .skip(skip)
      .limit(limit);

    return res.status(200).json({
      success: true,
      message: 'Rides retrieved successfully',
      data: {
        rides,
        page,
        limit,
        totalResults,
        totalPages,
      },
      count: rides.length,
      rides,
      page,
      limit,
      totalResults,
      totalPages,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all rides created by the authenticated driver
 * @route   GET /api/v1/rides/my
 * @access  Private (Authenticated Driver)
 */
const getMyRides = async (req, res, next) => {
  try {
    const filter = { driver: req.user._id };

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const rides = await Ride.find(filter)
      .populate('vehicle')
      .populate('driver', 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified')
      .sort({ departureTime: -1 });

    return res.status(200).json({
      success: true,
      message: 'Driver rides retrieved successfully',
      data: {
        count: rides.length,
        rides,
      },
      count: rides.length,
      rides,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single ride by ID
 * @route   GET /api/v1/rides/:id
 * @access  Public / Authenticated
 */
const getRideById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id)
      .populate('vehicle')
      .populate('driver', 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified');

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Ride retrieved successfully',
      data: {
        ride,
      },
      ride,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a scheduled ride
 * @route   PUT /api/v1/rides/:id
 * @access  Private (Driver Only)
 */
const updateRide = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    // Enforce ownership
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only modify your own rides.',
      });
    }

    // Only scheduled rides can be modified
    if (ride.status !== 'scheduled') {
      return res.status(400).json({
        success: false,
        message: `Cannot update a ride in '${ride.status}' status.`,
      });
    }

    const {
      availableSeats,
      contributionPerSeat,
      departureTime,
      pickupPolicy,
      amenities,
      notes,
    } = req.body;

    if (availableSeats !== undefined) {
      const parsed = Number(availableSeats);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > ride.totalSeats) {
        return res.status(400).json({
          success: false,
          message: `Available seats must be between 1 and ${ride.totalSeats}.`,
        });
      }
      if (parsed < ride.bookedSeats) {
        return res.status(400).json({
          success: false,
          message: `Available seats cannot be less than already booked seats (${ride.bookedSeats}).`,
        });
      }
      ride.availableSeats = parsed;
    }

    if (contributionPerSeat !== undefined) {
      const parsedContrib = Number(contributionPerSeat);
      if (isNaN(parsedContrib) || parsedContrib < 0) {
        return res.status(400).json({
          success: false,
          message: 'Contribution per seat must be a non-negative number.',
        });
      }
      ride.contributionPerSeat = parsedContrib;
    }

    if (departureTime !== undefined) {
      const newDepTime = new Date(departureTime);
      if (isNaN(newDepTime.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Departure time must be a valid date.',
        });
      }
      ride.departureTime = newDepTime;
    }

    if (pickupPolicy !== undefined) {
      if (!['exact', 'nearby'].includes(pickupPolicy)) {
        return res.status(400).json({
          success: false,
          message: 'Pickup policy must be exact or nearby.',
        });
      }
      ride.pickupPolicy = pickupPolicy;
    }

    if (amenities !== undefined) {
      ride.amenities = Array.isArray(amenities) ? amenities : [];
    }

    if (notes !== undefined) {
      ride.notes = String(notes).trim();
    }

    await ride.save();
    await ride.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Ride updated successfully.',
      ride,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Start passenger boarding for a scheduled ride
 * @route   PATCH /api/v1/rides/:id/start-boarding
 * @access  Private (Driver Only)
 */
const startBoarding = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id);
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    // Enforce driver ownership
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only start boarding for your own rides.',
      });
    }

    if (ride.status === 'boarding') {
      return res.status(409).json({
        success: false,
        message: 'Ride is already in boarding status.',
      });
    }

    if (ride.status === 'active') {
      return res.status(409).json({
        success: false,
        message: 'Cannot transition an active trip in progress back to boarding.',
      });
    }

    if (ride.status === 'completed') {
      return res.status(409).json({
        success: false,
        message: 'Cannot start boarding on a completed ride.',
      });
    }

    if (ride.status === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'Cannot start boarding on a cancelled ride.',
      });
    }

    if (ride.status !== 'scheduled') {
      return res.status(409).json({
        success: false,
        message: `Ride must be scheduled to start boarding. Current status: ${ride.status}.`,
      });
    }

    const updatedRide = await Ride.findOneAndUpdate(
      {
        _id: id,
        driver: req.user._id,
        status: 'scheduled',
      },
      {
        $set: { status: 'boarding' },
      },
      { new: true }
    );

    if (!updatedRide) {
      return res.status(409).json({
        success: false,
        message: 'Ride state conflict. Please refresh and try again.',
      });
    }

    await updatedRide.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Passenger boarding started successfully.',
      ride: updatedRide,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Start the trip / activate ride in progress
 * @route   PATCH /api/v1/rides/:id/start
 * @access  Private (Driver Only)
 */
const startTrip = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id);
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    // Enforce driver ownership
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only start your own rides.',
      });
    }

    if (ride.status === 'active') {
      return res.status(409).json({
        success: false,
        message: 'Trip is already in progress.',
      });
    }

    if (ride.status === 'scheduled') {
      return res.status(409).json({
        success: false,
        message: 'Cannot start trip directly from scheduled. Please start passenger boarding first.',
      });
    }

    if (ride.status === 'completed') {
      return res.status(409).json({
        success: false,
        message: 'Cannot start a completed ride.',
      });
    }

    if (ride.status === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'Cannot start a cancelled ride.',
      });
    }

    if (ride.status !== 'boarding') {
      return res.status(409).json({
        success: false,
        message: `Ride must be in boarding status to start trip. Current status: ${ride.status}.`,
      });
    }

    const updatedRide = await Ride.findOneAndUpdate(
      {
        _id: id,
        driver: req.user._id,
        status: 'boarding',
      },
      {
        $set: { status: 'active' },
      },
      { new: true }
    );

    if (!updatedRide) {
      return res.status(409).json({
        success: false,
        message: 'Ride state conflict. Please refresh and try again.',
      });
    }

    await updatedRide.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Trip started successfully. Journey is now in progress.',
      ride: updatedRide,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Complete an active trip and update associated bookings
 * @route   PATCH /api/v1/rides/:id/complete
 * @access  Private (Driver Only)
 */
const completeTrip = async (req, res, next) => {
  let session = null;
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id);
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    // Enforce driver ownership
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only complete your own rides.',
      });
    }

    if (ride.status === 'completed') {
      return res.status(409).json({
        success: false,
        message: 'Ride is already completed.',
      });
    }

    if (ride.status === 'cancelled') {
      return res.status(409).json({
        success: false,
        message: 'Cannot complete a cancelled ride.',
      });
    }

    if (ride.status === 'scheduled' || ride.status === 'boarding') {
      return res.status(409).json({
        success: false,
        message: `Cannot complete a ride that has not started. Current status: ${ride.status}.`,
      });
    }

    if (ride.status !== 'active') {
      return res.status(409).json({
        success: false,
        message: `Ride must be active to be completed. Current status: ${ride.status}.`,
      });
    }

    // Try MongoDB session transaction where available
    let useTransaction = false;
    try {
      session = await mongoose.startSession();
      session.startTransaction();
      useTransaction = true;
    } catch (_) {
      if (session) {
        try { await session.endSession(); } catch (e) {}
        session = null;
      }
      useTransaction = false;
    }

    let updatedRide;
    if (useTransaction) {
      try {
        updatedRide = await Ride.findOneAndUpdate(
          {
            _id: id,
            driver: req.user._id,
            status: 'active',
          },
          {
            $set: { status: 'completed' },
          },
          { new: true, session }
        );

        if (!updatedRide) {
          await session.abortTransaction();
          await session.endSession();
          session = null;
          return res.status(409).json({
            success: false,
            message: 'Ride state conflict. Please refresh and try again.',
          });
        }

        // 1. Transition all accepted bookings associated with this ride to completed
        await Booking.updateMany(
          { ride: id, status: 'accepted' },
          { $set: { status: 'completed' } },
          { session }
        );

        // 2. Reject any lingering pending bookings so none remain pending on a completed ride
        await Booking.updateMany(
          { ride: id, status: 'pending' },
          { $set: { status: 'rejected' } },
          { session }
        );

        await session.commitTransaction();
        await session.endSession();
        session = null;
      } catch (txErr) {
        if (session) {
          try { await session.abortTransaction(); } catch (_) {}
          try { await session.endSession(); } catch (_) {}
          session = null;
        }

        const isTxUnsupported =
          txErr.message &&
          (txErr.message.includes('replica set') ||
            txErr.message.includes('Transaction numbers are only allowed') ||
            txErr.message.includes('This MongoDB deployment does not support'));

        if (!isTxUnsupported) {
          throw txErr;
        }

        useTransaction = false;
      }
    }

    if (!useTransaction) {
      // Standalone non-replica set fallback
      updatedRide = await Ride.findOneAndUpdate(
        {
          _id: id,
          driver: req.user._id,
          status: 'active',
        },
        {
          $set: { status: 'completed' },
        },
        { new: true }
      );

      if (!updatedRide) {
        return res.status(409).json({
          success: false,
          message: 'Ride state conflict. Please refresh and try again.',
        });
      }

      await Booking.updateMany(
        { ride: id, status: 'accepted' },
        { $set: { status: 'completed' } }
      );

      await Booking.updateMany(
        { ride: id, status: 'pending' },
        { $set: { status: 'rejected' } }
      );
    }

    // Settle any escrow held transactions for completed ride
    try {
      const completedBookings = await Booking.find({ ride: id });
      const completedBookingIds = completedBookings.map(b => b._id);
      await PaymentTransaction.updateMany(
        { bookingId: { $in: completedBookingIds }, status: 'escrow_held' },
        { $set: { status: 'settled_to_driver' } }
      );
      await Booking.updateMany(
        { _id: { $in: completedBookingIds }, paymentStatus: 'paid' },
        { $set: { paymentStatus: 'escrow_released' } }
      );
    } catch (_) {}

    await updatedRide.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Trip completed successfully. All passenger bookings marked as completed.',
      ride: updatedRide,
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (_) {}
      try { await session.endSession(); } catch (_) {}
    }
    next(error);
  }
};

/**
 * @desc    Cancel a ride
 * @route   PATCH /api/v1/rides/:id/cancel
 * @access  Private (Driver Only)
 */
const cancelRide = async (req, res, next) => {
  let session = null;
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ride ID format.',
      });
    }

    const ride = await Ride.findById(id);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    // Enforce ownership
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only cancel your own rides.',
      });
    }

    if (ride.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Ride is already cancelled.',
      });
    }

    if (ride.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a completed ride.',
      });
    }

    if (ride.status === 'active') {
      return res.status(409).json({
        success: false,
        message: 'Cannot cancel an active trip in progress.',
      });
    }

    // Only scheduled and boarding rides can be cancelled
    if (ride.status !== 'scheduled' && ride.status !== 'boarding') {
      return res.status(409).json({
        success: false,
        message: `Cannot cancel a ride in '${ride.status}' status.`,
      });
    }

    // Try MongoDB session transaction where available
    let useTransaction = false;
    try {
      session = await mongoose.startSession();
      session.startTransaction();
      useTransaction = true;
    } catch (_) {
      if (session) {
        try { await session.endSession(); } catch (e) {}
        session = null;
      }
      useTransaction = false;
    }

    let updatedRide;
    if (useTransaction) {
      try {
        updatedRide = await Ride.findOneAndUpdate(
          {
            _id: id,
            driver: req.user._id,
            status: { $in: ['scheduled', 'boarding'] },
          },
          {
            $set: {
              status: 'cancelled',
              availableSeats: ride.totalSeats,
              bookedSeats: 0,
            },
          },
          { new: true, session }
        );

        if (!updatedRide) {
          await session.abortTransaction();
          await session.endSession();
          session = null;
          return res.status(409).json({
            success: false,
            message: 'Ride state conflict. Please refresh and try again.',
          });
        }

        // Find any paid bookings to ensure escrow payments are safely refunded
        const paidBookingsInTx = await Booking.find({
          ride: id,
          status: { $in: ['pending', 'accepted'] },
          paymentStatus: 'paid',
        }).session(session);
        const paidBookingIdsInTx = paidBookingsInTx.map((b) => b._id);

        // Mark any pending and accepted bookings as cancelled
        await Booking.updateMany(
          { ride: id, status: { $in: ['pending', 'accepted'] } },
          {
            $set: {
              status: 'cancelled',
              cancellationReason: 'Ride cancelled by driver before departure',
            },
          },
          { session }
        );

        if (paidBookingIdsInTx.length > 0) {
          await Booking.updateMany(
            { _id: { $in: paidBookingIdsInTx } },
            { $set: { paymentStatus: 'refunded' } },
            { session }
          );
          await PaymentTransaction.updateMany(
            { bookingId: { $in: paidBookingIdsInTx }, status: { $in: ['pending', 'escrow_held'] } },
            {
              $set: {
                status: 'refunded',
                refundedAt: new Date(),
                failureReason: 'Automatic refund: Planned ride cancelled by driver',
              },
            },
            { session }
          );
        }

        await session.commitTransaction();
        await session.endSession();
        session = null;
      } catch (txErr) {
        if (session) {
          try { await session.abortTransaction(); } catch (_) {}
          try { await session.endSession(); } catch (_) {}
          session = null;
        }

        const isTxUnsupported =
          txErr.message &&
          (txErr.message.includes('replica set') ||
            txErr.message.includes('Transaction numbers are only allowed') ||
            txErr.message.includes('This MongoDB deployment does not support'));

        if (!isTxUnsupported) {
          throw txErr;
        }

        useTransaction = false;
      }
    }

    if (!useTransaction) {
      updatedRide = await Ride.findOneAndUpdate(
        {
          _id: id,
          driver: req.user._id,
          status: { $in: ['scheduled', 'boarding'] },
        },
        {
          $set: {
            status: 'cancelled',
            availableSeats: ride.totalSeats,
            bookedSeats: 0,
          },
        },
        { new: true }
      );

      if (!updatedRide) {
        return res.status(409).json({
          success: false,
          message: 'Ride state conflict. Please refresh and try again.',
        });
      }

      // Find any paid bookings to ensure escrow payments are safely refunded
      const paidBookings = await Booking.find({
        ride: id,
        status: { $in: ['pending', 'accepted'] },
        paymentStatus: 'paid',
      });
      const paidBookingIds = paidBookings.map((b) => b._id);

      await Booking.updateMany(
        { ride: id, status: { $in: ['pending', 'accepted'] } },
        {
          $set: {
            status: 'cancelled',
            cancellationReason: 'Ride cancelled by driver before departure',
          },
        }
      );

      if (paidBookingIds.length > 0) {
        await Booking.updateMany(
          { _id: { $in: paidBookingIds } },
          { $set: { paymentStatus: 'refunded' } }
        );
        await PaymentTransaction.updateMany(
          { bookingId: { $in: paidBookingIds }, status: { $in: ['pending', 'escrow_held'] } },
          {
            $set: {
              status: 'refunded',
              refundedAt: new Date(),
              failureReason: 'Automatic refund: Planned ride cancelled by driver',
            },
          }
        );
      }
    }

    await updatedRide.populate([
      { path: 'vehicle' },
      { path: 'driver', select: 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified' },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Ride cancelled successfully. Associated bookings have been cancelled and capacity released.',
      ride: updatedRide,
    });
  } catch (error) {
    if (session) {
      try { await session.abortTransaction(); } catch (_) {}
      try { await session.endSession(); } catch (_) {}
    }
    next(error);
  }
};

/**
 * @desc    Calculate route between origin and destination via Google Maps Platform
 * @route   POST /api/v1/rides/calculate-route
 * @access  Private
 */
const calculateRoute = async (req, res, next) => {
  try {
    const { origin, destination } = req.body;

    if (!origin || !destination) {
      return res.status(400).json({
        success: false,
        message: 'Both origin and destination with latitude and longitude are required.',
      });
    }

    const originLat = Number(origin.latitude);
    const originLng = Number(origin.longitude);
    const destLat = Number(destination.latitude);
    const destLng = Number(destination.longitude);

    if (!isValidCoordinate(originLat, originLng) || !isValidCoordinate(destLat, destLng)) {
      return res.status(400).json({
        success: false,
        message: 'Valid coordinates are required for route calculation.',
      });
    }

    const result = await routeCalculationService.calculateRoute(
      { latitude: originLat, longitude: originLng, name: origin.name || '' },
      { latitude: destLat, longitude: destLng, name: destination.name || '' },
      { waypoints: req.body.waypoints || req.body.stopovers }
    );

    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Autocomplete places search
 * @route   GET /api/v1/rides/places/autocomplete
 * @access  Private
 */
const autocompletePlaces = async (req, res, next) => {
  try {
    const { input } = req.query;

    if (!input || String(input).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters.',
        predictions: [],
      });
    }

    const result = await nominatimService.autocompletePlaces(String(input).trim());

    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Calculate Haversine distance in kilometers between two coordinate points
 */
function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const KNOWN_HUBS = {
  bhuj: { lat: 23.2420, lng: 69.6669, name: 'Bhuj' },
  anjar: { lat: 23.1132, lng: 70.0278, name: 'Anjar' },
  gandhidham: { lat: 23.0753, lng: 70.1337, name: 'Gandhidham' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, name: 'Ahmedabad' },
  rajkot: { lat: 22.3039, lng: 70.8022, name: 'Rajkot' },
  vadodara: { lat: 22.3072, lng: 73.1812, name: 'Vadodara' },
  baroda: { lat: 22.3072, lng: 73.1812, name: 'Vadodara' },
  surat: { lat: 21.1702, lng: 72.8311, name: 'Surat' },
  bhavnagar: { lat: 21.7645, lng: 72.1519, name: 'Bhavnagar' },
  jamnagar: { lat: 22.4707, lng: 70.0577, name: 'Jamnagar' },
  gandhinagar: { lat: 23.2156, lng: 72.6369, name: 'Gandhinagar' },
  gift: { lat: 23.1611, lng: 72.6841, name: 'GIFT City' },
  'gift city': { lat: 23.1611, lng: 72.6841, name: 'GIFT City' },
  'sg highway': { lat: 23.0338, lng: 72.5074, name: 'SG Highway, Ahmedabad' },
  iscon: { lat: 23.0285, lng: 72.5068, name: 'ISCON Cross Road, Ahmedabad' },
  iskcon: { lat: 23.0285, lng: 72.5068, name: 'ISCON Cross Road, Ahmedabad' },
  thaltej: { lat: 23.0504, lng: 72.5168, name: 'Thaltej, Ahmedabad' },
  bopal: { lat: 23.0182, lng: 72.4831, name: 'South Bopal, Ahmedabad' },
  gota: { lat: 23.0840, lng: 72.5310, name: 'Gota, Ahmedabad' },
  vaishnodevi: { lat: 23.1287, lng: 72.5453, name: 'Vaishnodevi Circle, Ahmedabad' },
  kalawad: { lat: 22.2810, lng: 70.7620, name: 'Kalawad Road, Rajkot' },
  'kalawad road': { lat: 22.2810, lng: 70.7620, name: 'Kalawad Road, Rajkot' },
  madhapar: { lat: 22.3129, lng: 70.7815, name: 'Madhapar Chokdi, Rajkot' },
  'madhapar chowk': { lat: 22.3129, lng: 70.7815, name: 'Madhapar Chokdi, Rajkot' },
  trikon: { lat: 22.3012, lng: 70.8022, name: 'Trikon Baug, Rajkot' },
  'trikon baug': { lat: 22.3012, lng: 70.8022, name: 'Trikon Baug, Rajkot' },
  '150 feet ring road': { lat: 22.2905, lng: 70.7760, name: '150 Feet Ring Road, Rajkot' },
  aiims: { lat: 22.3550, lng: 70.7250, name: 'AIIMS Rajkot / Khandheri' },
  khandheri: { lat: 22.3550, lng: 70.7250, name: 'AIIMS Rajkot / Khandheri' },
  dhrol: { lat: 22.5680, lng: 70.4150, name: 'Dhrol' },
  digjam: { lat: 22.4580, lng: 70.0480, name: 'Digjam Circle, Jamnagar' },
  'digjam circle': { lat: 22.4580, lng: 70.0480, name: 'Digjam Circle, Jamnagar' },
  limbdi: { lat: 22.5650, lng: 71.8120, name: 'Limbdi' },
  chotila: { lat: 22.4230, lng: 71.1960, name: 'Chotila' },
  prahlad: { lat: 23.0125, lng: 72.5110, name: 'Prahlad Nagar, Ahmedabad' },
  'prahlad nagar': { lat: 23.0125, lng: 72.5110, name: 'Prahlad Nagar, Ahmedabad' },
  alkapuri: { lat: 22.3110, lng: 73.1810, name: 'Alkapuri, Vadodara' },
  majura: { lat: 21.1820, lng: 72.8220, name: 'Majura Gate, Surat' },
  'majura gate': { lat: 21.1820, lng: 72.8220, name: 'Majura Gate, Surat' },
  jubilee: { lat: 23.2510, lng: 69.6680, name: 'Jubilee Ground, Bhuj' },
  'jubilee ground': { lat: 23.2510, lng: 69.6680, name: 'Jubilee Ground, Bhuj' },
  geeta: { lat: 23.0150, lng: 72.5890, name: 'Geeta Mandir, Ahmedabad' },
  'geeta mandir': { lat: 23.0150, lng: 72.5890, name: 'Geeta Mandir, Ahmedabad' },
  vapi: { lat: 20.3708, lng: 72.9106, name: 'Vapi' },
  navsari: { lat: 20.9540, lng: 72.9320, name: 'Navsari' },
  valsad: { lat: 20.6120, lng: 72.9280, name: 'Valsad' },
  mehsana: { lat: 23.5880, lng: 72.3693, name: 'Mehsana' },
  morbi: { lat: 22.8125, lng: 70.8384, name: 'Morbi' },
};

function resolveHubCoordinates(text) {
  if (!text || typeof text !== 'string') return null;
  const clean = text.trim().toLowerCase();
  // 1. Direct match or substring in text
  for (const [key, hub] of Object.entries(KNOWN_HUBS)) {
    if (clean.includes(key) || key.includes(clean)) {
      return hub;
    }
  }
  // 2. Token match
  const tokens = clean.split(/[\s,.-]+/);
  for (const token of tokens) {
    if (token.length >= 3 && KNOWN_HUBS[token]) {
      return KNOWN_HUBS[token];
    }
  }
  return null;
}

/**
 * @desc    Search available rides matching passenger criteria
 * @route   GET /api/v1/rides/search
 * @access  Public / Optional Auth (Excludes driver's own rides if authenticated)
 */
const searchRides = async (req, res, next) => {
  try {
    const {
      originLat: rawOriginLat,
      originLng: rawOriginLng,
      destLat: rawDestLat,
      destLng: rawDestLng,
      originText,
      destText,
      origin: originParam,
      destination: destParam,
      departureDate,
      departureTime,
      seats = 1,
      maxPickupDistanceKm = 30,
      maxDropDistanceKm = 30,
      timeWindowHours = 24,
      pickupPolicy,
      minContribution,
      maxContribution,
    } = req.query;

    // 1. Validate passenger seats
    const parsedSeats = parseInt(seats, 10);
    if (isNaN(parsedSeats) || parsedSeats < 1 || parsedSeats > 8) {
      return res.status(400).json({
        success: false,
        message: 'Passenger count must be an integer between 1 and 8.',
      });
    }

    // 2. Resolve origin coordinates
    let originLat = rawOriginLat !== undefined ? Number(rawOriginLat) : null;
    let originLng = rawOriginLng !== undefined ? Number(rawOriginLng) : null;

    if ((originLat === null || isNaN(originLat)) && (originText || originParam)) {
      const hub = resolveHubCoordinates(originText || originParam);
      if (hub) {
        originLat = hub.lat;
        originLng = hub.lng;
      }
    }

    // 3. Resolve destination coordinates
    let destLat = rawDestLat !== undefined ? Number(rawDestLat) : null;
    let destLng = rawDestLng !== undefined ? Number(rawDestLng) : null;

    if ((destLat === null || isNaN(destLat)) && (destText || destParam)) {
      const hub = resolveHubCoordinates(destText || destParam);
      if (hub) {
        destLat = hub.lat;
        destLng = hub.lng;
      }
    }

    // 4. Validate coordinates if explicitly supplied
    if (rawOriginLat !== undefined || rawOriginLng !== undefined) {
      if (!isValidCoordinate(originLat, originLng)) {
        return res.status(400).json({
          success: false,
          message: 'Origin coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
        });
      }
    }

    if (rawDestLat !== undefined || rawDestLng !== undefined) {
      if (!isValidCoordinate(destLat, destLng)) {
        return res.status(400).json({
          success: false,
          message: 'Destination coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
        });
      }
    }

    // 5. Build base MongoDB filter
    const query = {
      status: { $in: ['scheduled', 'boarding'] },
      availableSeats: { $gte: parsedSeats },
    };

    // If authenticated user is searching, do not return their own offered rides
    if (req.user && req.user._id) {
      query.driver = { $ne: req.user._id };
    }

    // Geospatial filtering: $centerSphere radius is in radians
    const EARTH_RADIUS_KM = 6378.1;
    const parsedPickupDist = Math.max(1, Math.min(100, Number(maxPickupDistanceKm) || 30));
    const parsedDropDist = Math.max(1, Math.min(100, Number(maxDropDistanceKm) || 30));

    if (originLat !== null && originLng !== null && isValidCoordinate(originLat, originLng)) {
      const pickupRadiusRad = parsedPickupDist / EARTH_RADIUS_KM;
      query['origin.point'] = {
        $geoWithin: {
          $centerSphere: [[originLng, originLat], pickupRadiusRad],
        },
      };
    }

    if (destLat !== null && destLng !== null && isValidCoordinate(destLat, destLng)) {
      const dropRadiusRad = parsedDropDist / EARTH_RADIUS_KM;
      query['destination.point'] = {
        $geoWithin: {
          $centerSphere: [[destLng, destLat], dropRadiusRad],
        },
      };
    }

    // Departure time filtering
    let requestedDateTime = null;
    if (departureDate) {
      const parsedDate = new Date(departureDate);
      if (!isNaN(parsedDate.getTime())) {
        requestedDateTime = parsedDate;
      }
    } else if (departureTime) {
      const parsedTime = new Date(departureTime);
      if (!isNaN(parsedTime.getTime())) {
        requestedDateTime = parsedTime;
      }
    }

    const parsedWindowHours = Math.max(1, Math.min(72, Number(timeWindowHours) || 24));
    const windowMs = parsedWindowHours * 60 * 60 * 1000;
    const now = new Date(Date.now() - 30 * 60 * 1000); // 30 minute grace period for ongoing boarding

    if (requestedDateTime) {
      const isDateOnly = typeof departureDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(departureDate.trim());
      if (isDateOnly) {
        const startOfDay = new Date(requestedDateTime);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(requestedDateTime);
        endOfDay.setHours(23, 59, 59, 999);
        query.departureTime = {
          $gte: new Date(Math.max(now.getTime(), startOfDay.getTime())),
          $lte: endOfDay,
        };
      } else {
        const minBound = new Date(Math.max(now.getTime(), requestedDateTime.getTime() - windowMs));
        const maxBound = new Date(requestedDateTime.getTime() + windowMs);
        query.departureTime = { $gte: minBound, $lte: maxBound };
      }
    } else {
      query.departureTime = { $gte: now };
    }

    // Optional pickup policy filter
    if (pickupPolicy === 'exact' || pickupPolicy === 'nearby') {
      query.pickupPolicy = pickupPolicy;
    }

    // Optional contribution filter
    if (minContribution !== undefined || maxContribution !== undefined) {
      query.contributionPerSeat = {};
      if (minContribution !== undefined && !isNaN(Number(minContribution))) {
        query.contributionPerSeat.$gte = Number(minContribution);
      }
      if (maxContribution !== undefined && !isNaN(Number(maxContribution))) {
        query.contributionPerSeat.$lte = Number(maxContribution);
      }
    }

    // 6. Execute query
    let candidateRides = await Ride.find(query)
      .populate('vehicle')
      .populate('driver', 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified')
      .sort({ departureTime: 1 })
      .limit(50)
      .lean();

    // If strict time window produced 0 results, relax time filter to find scheduled rides for origin/destination
    if (candidateRides.length === 0 && query.departureTime && (query['origin.point'] || query['destination.point'])) {
      const relaxedQuery = { ...query };
      delete relaxedQuery.departureTime;
      relaxedQuery.status = { $in: ['scheduled', 'boarding'] };
      candidateRides = await Ride.find(relaxedQuery)
        .populate('vehicle')
        .populate('driver', 'name email phone profileImage city rating isVerified isPhoneVerified isIdentityVerified')
        .sort({ departureTime: 1 })
        .limit(25)
        .lean();
    }

    // 7. Calculate passenger route ONCE
    let passengerPoints = [];
    if (
      originLat !== null &&
      originLng !== null &&
      destLat !== null &&
      destLng !== null &&
      isValidCoordinate(originLat, originLng) &&
      isValidCoordinate(destLat, destLng)
    ) {
      try {
        const isTestEnv =
          process.env.NODE_ENV === 'test' ||
          process.execArgv.includes('--test') ||
          process.argv.some((arg) => typeof arg === 'string' && arg.includes('test'));

        if (!isTestEnv) {
          const routeResult = await routeCalculationService.calculateRoute(
            { latitude: originLat, longitude: originLng },
            { latitude: destLat, longitude: destLng }
          );
          if (routeResult && routeResult.success && routeResult.encodedPolyline) {
            passengerPoints = decodePolyline(routeResult.encodedPolyline);
          }
        }
      } catch (err) {
        passengerPoints = generateFallbackRoute(
          { latitude: originLat, longitude: originLng },
          { latitude: destLat, longitude: destLng },
          25
        );
      }

      if (passengerPoints.length === 0) {
        passengerPoints = generateFallbackRoute(
          { latitude: originLat, longitude: originLng },
          { latitude: destLat, longitude: destLng },
          25
        );
      }
    }

    // 8. Evaluate and rank candidates using the Intelligent Route Match Engine
    const results = routeMatchService.evaluateAndRankCandidates({
      passengerOrigin:
        originLat !== null && originLng !== null
          ? { latitude: originLat, longitude: originLng }
          : null,
      passengerDestination:
        destLat !== null && destLng !== null
          ? { latitude: destLat, longitude: destLng }
          : null,
      passengerDepartureTime: requestedDateTime,
      passengerPoints,
      candidateRides,
      requestedSeats: parsedSeats,
    });

    // Stage 2: Filter candidates by deviation tolerance
    const filteredResults = results.filter((item) => {
      if (originLat !== null && originLng !== null) {
        if (item.pickupDistanceKm > parsedPickupDist) return false;
      }
      if (destLat !== null && destLng !== null) {
        if (item.destinationDistanceKm > parsedDropDist) return false;
      }
      return true;
    });

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || (req.query.page ? 10 : 20)));
    const totalResults = filteredResults.length;
    const totalPages = Math.ceil(totalResults / limit) || 1;
    const paginatedResults = filteredResults.slice((page - 1) * limit, page * limit);

    return res.status(200).json({
      success: true,
      message: 'Rides found successfully',
      data: {
        results: paginatedResults,
        page,
        limit,
        totalResults,
        totalPages,
      },
      count: paginatedResults.length,
      results: paginatedResults,
      page,
      limit,
      totalResults,
      totalPages,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get live Gujarat Highway Corridors and dynamic pricing
 * @route   GET /api/v1/rides/corridors
 * @access  Public / Optional Auth
 */
const getCorridors = async (req, res, next) => {
  try {
    const activeRides = await Ride.find({
      status: { $in: ['scheduled', 'active', 'boarding'] },
      availableSeats: { $gt: 0 },
    }).select('origin destination contributionPerSeat').lean();

    const corridors = [
      {
        id: 'corridor_amd_raj',
        from: 'Ahmedabad',
        to: 'Rajkot',
        price: null,
        distanceKm: 214,
        avgDurationMinutes: null,
        viaHighway: 'NH47',
        fromLat: 23.0225,
        fromLng: 72.5714,
        toLat: 22.3039,
        toLng: 70.8022,
        activeDriversCount: 0,
        avgSpeedKmh: null,
        isEvFastlane: false,
      },
      {
        id: 'corridor_sur_bdq',
        from: 'Surat',
        to: 'Vadodara',
        price: null,
        distanceKm: 152,
        avgDurationMinutes: null,
        viaHighway: 'NH48',
        fromLat: 21.1702,
        fromLng: 72.8311,
        toLat: 22.3072,
        toLng: 73.1812,
        activeDriversCount: 0,
        avgSpeedKmh: null,
        isEvFastlane: false,
      },
      {
        id: 'corridor_bhuj_amd',
        from: 'Bhuj',
        to: 'Ahmedabad',
        price: null,
        distanceKm: 332,
        avgDurationMinutes: null,
        viaHighway: 'NH947',
        fromLat: 23.2420,
        fromLng: 69.6669,
        toLat: 23.0225,
        toLng: 72.5714,
        activeDriversCount: 0,
        avgSpeedKmh: null,
        isEvFastlane: false,
      },
      {
        id: 'corridor_raj_sur',
        from: 'Rajkot',
        to: 'Surat',
        price: null,
        distanceKm: 420,
        avgDurationMinutes: null,
        viaHighway: 'NH47',
        fromLat: 22.3039,
        fromLng: 70.8022,
        toLat: 21.1702,
        toLng: 72.8311,
        activeDriversCount: 0,
        avgSpeedKmh: null,
        isEvFastlane: false,
      },
      {
        id: 'corridor_morbi_raj',
        from: 'Morbi',
        to: 'Rajkot',
        price: null,
        distanceKm: 68,
        avgDurationMinutes: null,
        viaHighway: 'SH24',
        fromLat: 22.8120,
        fromLng: 70.8370,
        toLat: 22.3039,
        toLng: 70.8022,
        activeDriversCount: 0,
        avgSpeedKmh: null,
        isEvFastlane: false,
      },
    ];

    corridors.forEach(c => {
      const matching = activeRides.filter(r =>
        r.origin?.city?.toLowerCase() === c.from.toLowerCase() &&
        r.destination?.city?.toLowerCase() === c.to.toLowerCase()
      );
      c.activeDriversCount = matching.length;
      const prices = matching.map(r => r.contributionPerSeat).filter(p => Number.isFinite(p) && p >= 0);
      c.price = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;
    });

    return res.status(200).json({
      success: true,
      message: 'Corridors retrieved successfully',
      data: corridors,
      count: corridors.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Start or end a live rest/stopover break during an active trip (Driver Only)
 * @route   PATCH /api/v1/rides/:id/break
 * @access  Private (Driver of the ride)
 */
const manageRideBreak = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reason = 'Rest / refreshment break', locationName = '' } = req.body || {};

    if (!['start', 'end'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be "start" or "end".',
      });
    }

    const ride = await Ride.findById(id);
    if (!ride) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }
    if (ride.driver.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the ride driver can manage in-trip breaks.',
      });
    }
    if (ride.status !== 'active') {
      return res.status(409).json({
        success: false,
        message: `Breaks can only be managed while the ride is active (current status: ${ride.status}).`,
      });
    }

    const cleanReason = String(reason || 'Rest / refreshment break').trim().slice(0, 120);
    const cleanLocation = String(locationName || '').trim().slice(0, 120);

    let updatedRide;
    if (action === 'start') {
      if (ride.activeBreak?.isOnBreak) {
        return res.status(409).json({
          success: false,
          message: 'A break is already active for this ride.',
        });
      }
      const nextBreak = {
        isOnBreak: true,
        reason: cleanReason,
        locationName: cleanLocation,
        startedAt: new Date(),
        endedAt: null,
      };
      const label = cleanLocation ? `${cleanReason} at ${cleanLocation}` : cleanReason;
      updatedRide = await Ride.findByIdAndUpdate(
        id,
        { $set: { activeBreak: nextBreak }, $push: { breakDisclosures: label } },
        { new: true }
      );
    } else {
      if (!ride.activeBreak?.isOnBreak) {
        return res.status(409).json({
          success: false,
          message: 'No active break to end for this ride.',
        });
      }
      updatedRide = await Ride.findByIdAndUpdate(
        id,
        { $set: { 'activeBreak.isOnBreak': false, 'activeBreak.endedAt': new Date() } },
        { new: true }
      );
    }

    return res.status(200).json({
      success: true,
      message: action === 'start' ? 'Ride break started.' : 'Ride resumed from break.',
      data: {
        rideId: updatedRide._id,
        activeBreak: updatedRide.activeBreak,
        breakDisclosures: updatedRide.breakDisclosures,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRide,
  getRides,
  getMyRides,
  getRideById,
  updateRide,
  cancelRide,
  startBoarding,
  startTrip,
  completeTrip,
  manageRideBreak,
  calculateRoute,
  autocompletePlaces,
  searchRides,
  getCorridors,
};


