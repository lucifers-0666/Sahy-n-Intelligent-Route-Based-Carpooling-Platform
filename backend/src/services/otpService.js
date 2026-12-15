const crypto = require('crypto');

const SMS_TIMEOUT_MS = 8000;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SMS_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

class OtpService {
  /**
   * Generates a 6-digit cryptographically secure numeric OTP code.
   */
  generateOtpCode(length = 6) {
    if (length === 6) {
      return crypto.randomInt(100000, 1000000).toString();
    }
    const min = Math.pow(10, length - 1);
    const max = Math.pow(10, length) - 1;
    return crypto.randomInt(min, max + 1).toString();
  }

  /**
   * Dispatches OTP to recipient via configured SMS gateway (Fast2SMS / Twilio / 2Factor)
   * with explicit timeouts and fail-closed production behavior.
   *
   * @returns {Promise<{
   *   success: boolean,
   *   accepted: boolean,
   *   recipient: string,
   *   provider: string,
   *   providerReference: string|null,
   *   retryable: boolean,
   *   devMode: boolean,
   *   errorCode: string|null,
   *   message: string
   * }>}
   */
  async sendOtp(recipient, otpCode) {
    const isProd = process.env.NODE_ENV === 'production';
    const providerFailures = [];
    // Test runs must never dispatch real SMS, even when local credentials exist.
    if (!isProd && (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT)) {
      return { success: true, accepted: true, recipient, provider: 'test',
        providerReference: null, retryable: false, devMode: true,
        errorCode: null, message: 'Isolated test OTP accepted; no SMS sent' };
    }


    // 1. In non-production only, display in local dev terminal for testing
    if (!isProd) {
      console.log('\n======================================================');
      console.log('[SAHYĀN OTP DISPATCH]');
      console.log(`  Recipient : ${recipient}`);
      console.log(`  OTP Code  : ${otpCode}`);
      console.log('  Valid for : 10 minutes');
      console.log('======================================================\n');
    }

    // 2. Fast2SMS Gateway
    if (process.env.FAST2SMS_API_KEY && process.env.FAST2SMS_API_KEY.trim() !== '') {
      try {
        const cleanPhone = recipient.replace(/\D/g, '').slice(-10);
        const apiKey = process.env.FAST2SMS_API_KEY.trim();

        const response = await fetchWithTimeout('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            Authorization: apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            route: 'q',
            message: `Your Sahyan verification code is: ${otpCode}. Valid for 10 minutes.`,
            numbers: cleanPhone,
          }),
        });

        let data = await response.json();

        if (!data.return && (data.status_code === 996 || data.status_code === 999)) {
          const otpRouteResponse = await fetchWithTimeout('https://www.fast2sms.com/dev/bulkV2', {
            method: 'POST',
            headers: {
              Authorization: apiKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              route: 'otp',
              variables_values: otpCode,
              numbers: cleanPhone,
            }),
          });
          const otpRouteData = await otpRouteResponse.json();
          if (otpRouteData.return) {
            data = otpRouteData;
          }
        }

        if (data.return) {
          return {
            success: true,
            accepted: true,
            recipient,
            provider: 'fast2sms',
            providerReference: data.request_id || null,
            retryable: false,
            devMode: false,
            errorCode: null,
            message: 'OTP accepted by Fast2SMS gateway',
          };
        }

        const errMsg = data.message || `Fast2SMS error code ${data.status_code || 'unknown'}`;
        providerFailures.push(`fast2sms: ${errMsg}`);
        console.warn(`[Fast2SMS Notice] ${errMsg}`);
      } catch (err) {
        const msg = err.name === 'AbortError' ? 'Fast2SMS request timed out' : err.message;
        providerFailures.push(`fast2sms: ${msg}`);
        console.error('[Fast2SMS Exception]', msg);
      }
    }

    // 3. Twilio Gateway
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) {
      try {
        const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
        const params = new URLSearchParams({
          To: recipient.startsWith('+') ? recipient : `+91${recipient.replace(/\D/g, '').slice(-10)}`,
          From: process.env.TWILIO_PHONE_NUMBER,
          Body: `Your Sahyān verification code is: ${otpCode}. Valid for 10 minutes.`,
        });

        const response = await fetchWithTimeout(
          `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          }
        );
        const data = await response.json();
        if (response.ok) {
          return {
            success: true,
            accepted: true,
            recipient,
            provider: 'twilio',
            providerReference: data.sid || null,
            retryable: false,
            devMode: false,
            errorCode: null,
            message: 'OTP accepted by Twilio gateway',
          };
        }
        providerFailures.push(`twilio: ${data.message || response.status}`);
        console.warn(`[Twilio Error] ${data.message || response.status}`);
      } catch (err) {
        const msg = err.name === 'AbortError' ? 'Twilio request timed out' : err.message;
        providerFailures.push(`twilio: ${msg}`);
        console.error('[Twilio Exception]', msg);
      }
    }

    // 4. 2Factor.in Gateway
    if (process.env.TWO_FACTOR_API_KEY && process.env.TWO_FACTOR_API_KEY.trim() !== '') {
      try {
        const cleanPhone = recipient.replace(/\D/g, '').slice(-10);
        const url = `https://2factor.in/API/V1/${process.env.TWO_FACTOR_API_KEY.trim()}/SMS/91${cleanPhone}/${otpCode}`;
        const response = await fetchWithTimeout(url);
        const data = await response.json();
        if (data && data.Status === 'Success') {
          return {
            success: true,
            accepted: true,
            recipient,
            provider: '2factor',
            providerReference: data.Details || null,
            retryable: false,
            devMode: false,
            errorCode: null,
            message: 'OTP accepted by 2Factor.in gateway',
          };
        }
        providerFailures.push(`2factor: ${data?.Details || 'Failed'}`);
        console.warn(`[2Factor.in Error] ${data?.Details || 'Failed to dispatch SMS'}`);
      } catch (err) {
        const msg = err.name === 'AbortError' ? '2Factor request timed out' : err.message;
        providerFailures.push(`2factor: ${msg}`);
        console.error('[2Factor.in Exception]', msg);
      }
    }

    // 5. Production fail-closed: never claim OTP was sent when all providers failed or none configured
    if (isProd) {
      return {
        success: false,
        accepted: false,
        recipient,
        provider: providerFailures.length > 0 ? 'failed_all' : 'none',
        providerReference: null,
        retryable: providerFailures.length > 0,
        devMode: false,
        errorCode: providerFailures.length > 0 ? 'SMS_PROVIDER_FAILED' : 'SMS_PROVIDER_NOT_CONFIGURED',
        message: 'Unable to dispatch verification code via SMS provider.',
      };
    }

    // Explicit development-mode fallback
    return {
      success: true,
      accepted: true,
      recipient,
      provider: 'console_dev',
      providerReference: null,
      retryable: false,
      devMode: true,
      errorCode: null,
      message: 'OTP logged in development console (SMS provider not active)',
    };
  }

  /**
   * Checks if user has exceeded OTP request rate limits:
   * - Enforces 60-second cooldown between consecutive requests
   * - Enforces maximum 5 requests within a 10-minute rolling window
   */
  isRateLimited(userOtpInfo) {
    if (!userOtpInfo || !userOtpInfo.lastRequestedAt) return false;
    const now = new Date();
    const diffSeconds = (now - new Date(userOtpInfo.lastRequestedAt)) / 1000;

    // Cooldown: at least 60 seconds between requests
    if (diffSeconds < 60) {
      return true;
    }

    // Max 5 attempts within 10 minutes window
    const diffMins = diffSeconds / 60;
    if (diffMins < 10 && userOtpInfo.attempts >= 5) {
      return true;
    }

    return false;
  }
}

module.exports = new OtpService();
