const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    body: {
      type: String,
      required: [true, 'Announcement body is required'],
      trim: true,
      maxlength: [1000, 'Body cannot exceed 1000 characters'],
    },
    targetAudience: {
      type: String,
      enum: ['all', 'drivers', 'passengers', 'ride_participants'],
      default: 'all',
      index: true,
    },
    targetRideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'failed'],
      default: 'draft',
      index: true,
    },
    deliveryStats: {
      intendedCount: { type: Number, default: 0 },
      inAppCreatedCount: { type: Number, default: 0 },
      pushSentCount: { type: Number, default: 0 },
      pushFailedCount: { type: Number, default: 0 },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Announcement', announcementSchema);
