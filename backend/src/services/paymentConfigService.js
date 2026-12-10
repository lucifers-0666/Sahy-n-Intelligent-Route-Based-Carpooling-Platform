/**
 * Centralized Payment Mode & Gateway Configuration Service for Sahyān.
 *
 * Enforces explicit separation between 'sandbox' and 'live' payment modes.
 * Never fabricates live gateway order or refund identifiers.
 * Fails closed if live payment mode is requested without valid gateway credentials.
 */

const GATEWAY_TIMEOUT_MS = 10000;

function isLiveGatewayConfigured() {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_ID.trim() !== '' &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_KEY_SECRET.trim() !== ''
  );
}

/**
 * Resolve the authoritative platform payment mode.
 * Returns 'live' ONLY when PAYMENT_MODE === 'live' AND Razorpay credentials exist.
 * Defaults to 'sandbox'.
 */
function getPaymentMode() {
  const configuredMode = (process.env.PAYMENT_MODE || 'sandbox').toLowerCase().trim();
  if (configuredMode === 'live' && isLiveGatewayConfigured()) {
    return 'live';
  }
  return 'sandbox';
}

/**
 * Create an order with the authoritative live Razorpay API.
 * Throws if live credentials are missing or gateway returns an error.
 */
async function createLiveRazorpayOrder({ amountInr, currency = 'INR', receipt, notes = {} }) {
  if (!isLiveGatewayConfigured()) {
    throw new Error('LIVE_GATEWAY_NOT_CONFIGURED');
  }

  const keyId = process.env.RAZORPAY_KEY_ID.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET.trim();
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);

  try {
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100), // Integer minor units (paise)
        currency,
        receipt: String(receipt).slice(0, 40),
        notes,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) {
      throw new Error(data?.error?.description || `Razorpay order creation failed (${response.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Request an actual refund from the live Razorpay API.
 * Throws if live credentials are missing or gateway returns an error.
 */
async function createLiveRazorpayRefund({ paymentId, amountInr, notes = {} }) {
  if (!isLiveGatewayConfigured()) {
    throw new Error('LIVE_GATEWAY_NOT_CONFIGURED');
  }
  if (!paymentId) {
    throw new Error('MISSING_GATEWAY_PAYMENT_ID');
  }

  const keyId = process.env.RAZORPAY_KEY_ID.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET.trim();
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);

  try {
    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100),
        notes,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) {
      throw new Error(data?.error?.description || `Razorpay refund failed (${response.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  isLiveGatewayConfigured,
  getPaymentMode,
  createLiveRazorpayOrder,
  createLiveRazorpayRefund,
};
