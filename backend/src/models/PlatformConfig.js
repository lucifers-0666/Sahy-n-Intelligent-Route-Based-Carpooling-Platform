const mongoose = require('mongoose');

const serviceAreaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    state: { type: String, default: 'Gujarat', trim: true },
    center: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
    },
    radiusKm: { type: Number, default: 50, min: 5, max: 500 },
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const configHistorySchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, trim: true },
    previousValues: { type: mongoose.Schema.Types.Mixed, default: {} },
    updatedValues: { type: mongoose.Schema.Types.Mixed, default: {} },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const platformConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    maxSeatsPerRide: { type: Number, default: 6, min: 1, max: 8 },
    maxContributionPerSeat: { type: Number, default: 1500, min: 50, max: 10000 },
    maxRideDistanceKm: { type: Number, default: 1000, min: 10, max: 3000 },
    requireDriverVerification: { type: Boolean, default: true },
    requireVehicleVerification: { type: Boolean, default: true },
    autoEscalateSafetyHours: { type: Number, default: 24, min: 1, max: 168 },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: { type: String, default: '' },
    notificationsEnabled: { type: Boolean, default: true },
    defaultCity: { type: String, default: 'Ahmedabad', trim: true },
    serviceAreas: {
      type: [serviceAreaSchema],
      default: [
        { name: 'Ahmedabad', state: 'Gujarat', center: { latitude: 23.0225, longitude: 72.5714 }, radiusKm: 60, active: true },
        { name: 'Gandhinagar', state: 'Gujarat', center: { latitude: 23.2156, longitude: 72.6369 }, radiusKm: 40, active: true },
        { name: 'Vadodara', state: 'Gujarat', center: { latitude: 22.3072, longitude: 73.1812 }, radiusKm: 50, active: true },
        { name: 'Surat', state: 'Gujarat', center: { latitude: 21.1702, longitude: 72.8311 }, radiusKm: 55, active: true },
        { name: 'Rajkot', state: 'Gujarat', center: { latitude: 22.3039, longitude: 70.8022 }, radiusKm: 50, active: true },
      ],
    },
    featureFlags: {
      googleSignInEnabled: { type: Boolean, default: true },
      otpFallbackEnabled: { type: Boolean, default: true },
      liveTelemetryEnabled: { type: Boolean, default: true },
      disputesModuleEnabled: { type: Boolean, default: true },
    },
    history: {
      type: [configHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

platformConfigSchema.statics.getGlobal = async function () {
  let doc = await this.findOne({ key: 'global' });
  if (!doc) {
    doc = await this.create({ key: 'global' });
  }
  return doc;
};

module.exports = mongoose.model('PlatformConfig', platformConfigSchema);
