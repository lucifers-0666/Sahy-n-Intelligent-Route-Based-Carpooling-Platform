const Notification = require('../models/Notification');
const User = require('../models/User');
const mongoose = require('mongoose');

/**
 * GET /api/v1/notifications
 * Get in-app notifications for authenticated user
 */
const getNotifications = async (req, res, next) => {
  try {
    const { category } = req.query;
    const filter = { user: req.user._id };

    if (category && ['booking', 'ride', 'safety', 'system'].includes(category)) {
      filter.category = category;
    }

    const notifications = await Notification.find(filter).sort({ createdAt: -1 }).limit(50);
    const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });

    return res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/notifications/:id/read
 * Mark a single notification as read
 */
const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification id' });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });

    return res.status(200).json({
      success: true,
      data: notification,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/notifications/read-all
 * Mark all notifications as read for current user
 */
const markAllAsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount,
      unreadCount: 0,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/notifications/:id
 * Dismiss or delete a notification
 */
const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification id' });
    }

    const deleted = await Notification.findOneAndDelete({ _id: id, user: req.user._id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });

    return res.status(200).json({
      success: true,
      message: 'Notification dismissed',
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/notifications/device-token
 * Register or refresh an FCM device token for the authenticated user.
 * Also removes that token from any other user record on account switch.
 */
const registerDeviceToken = async (req, res, next) => {
  try {
    const { token, platform = 'android', deviceId = '' } = req.body || {};
    if (!token || typeof token !== 'string' || token.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Valid FCM device token is required',
      });
    }

    const cleanToken = token.trim();
    const validPlatform = ['android', 'ios', 'web'].includes(platform) ? platform : 'android';

    // Disassociate this device token from any previous user (account switching safety)
    await User.updateMany(
      { _id: { $ne: req.user._id }, 'deviceTokens.token': cleanToken },
      { $pull: { deviceTokens: { token: cleanToken } } }
    );

    // Remove existing entry for this token/deviceId on current user and push refreshed entry
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { deviceTokens: { token: cleanToken } } }
    );
    await User.updateOne(
      { _id: req.user._id },
      {
        $push: {
          deviceTokens: {
            $each: [
              {
                token: cleanToken,
                platform: validPlatform,
                deviceId: String(deviceId || '').trim().slice(0, 128),
                updatedAt: new Date(),
              },
            ],
            $slice: -10, // Bound max stored device tokens per user
          },
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Device notification token registered',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/notifications/device-token
 * Remove an FCM device token for the authenticated user
 */
const removeDeviceToken = async (req, res, next) => {
  try {
    const { token, deviceId } = req.body || {};
    if (!token && !deviceId) {
      return res.status(400).json({
        success: false,
        message: 'token or deviceId is required',
      });
    }

    const pullCriteria = token ? { token: String(token).trim() } : { deviceId: String(deviceId).trim() };
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { deviceTokens: pullCriteria } }
    );

    return res.status(200).json({
      success: true,
      message: 'Device notification token removed',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  registerDeviceToken,
  removeDeviceToken,
};
