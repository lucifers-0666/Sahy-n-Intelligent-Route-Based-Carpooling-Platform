/**
 * Firebase Cloud Messaging (FCM) Push Notification Dispatch Service for Sahyān.
 *
 * Sends device-level push notifications to registered user device tokens when
 * Firebase Admin SDK is configured. Automatically prunes invalid/unregistered
 * tokens from MongoDB. Never throws or aborts the caller's business workflow.
 */

const { getMessaging } = require('firebase-admin/messaging');
const { initFirebase } = require('../config/firebase');
const User = require('../models/User');

/**
 * Send push notification to all registered devices of a MongoDB user.
 * @param {Object} params
 * @param {string|Object} params.userId - MongoDB User ID
 * @param {string} params.title - Non-sensitive notification title
 * @param {string} params.body - Non-sensitive notification body (never include OTP/PIN/PII)
 * @param {Object} [params.data] - Routing metadata (string key/value pairs)
 * @returns {Promise<{ sent: number, failed: number, skipped: boolean }>}
 */
async function sendPushToUser({ userId, title, body, data = {} }) {
  try {
    const user = await User.findById(userId).select('deviceTokens preferences');
    if (!user || !user.deviceTokens || user.deviceTokens.length === 0) {
      return { sent: 0, failed: 0, skipped: true };
    }

    if (user.preferences && user.preferences.notifications === false) {
      return { sent: 0, failed: 0, skipped: true };
    }

    const { getApps } = initFirebase();
    if (getApps().length === 0) {
      return { sent: 0, failed: 0, skipped: true };
    }

    const tokens = user.deviceTokens.map((d) => d.token).filter(Boolean);
    if (tokens.length === 0) {
      return { sent: 0, failed: 0, skipped: true };
    }

    // Ensure all data payload values are strings per FCM specification
    const stringData = {};
    for (const [k, v] of Object.entries(data || {})) {
      if (v !== undefined && v !== null) {
        stringData[k] = String(v);
      }
    }

    const response = await getMessaging().sendEachForMulticast({
      tokens,
      notification: {
        title: String(title || 'Sahyān'),
        body: String(body || ''),
      },
      data: stringData,
    });

    // Prune invalid or unregistered tokens automatically
    const invalidTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success && resp.error) {
        const code = resp.error.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await User.updateOne(
        { _id: user._id },
        { $pull: { deviceTokens: { token: { $in: invalidTokens } } } }
      );
    }

    return {
      sent: response.successCount || 0,
      failed: response.failureCount || 0,
      skipped: false,
    };
  } catch (err) {
    console.warn('[FCM Dispatch Notice]', err.message);
    return { sent: 0, failed: 0, skipped: true };
  }
}

module.exports = {
  sendPushToUser,
};
