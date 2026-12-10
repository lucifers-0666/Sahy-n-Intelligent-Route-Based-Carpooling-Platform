/**
 * Centralized Transactional Email Delivery Service for Sahyān.
 *
 * Supports configurable transactional providers via environment variables:
 *   1. Resend API (RESEND_API_KEY, EMAIL_FROM)
 *   2. SendGrid API (SENDGRID_API_KEY, EMAIL_FROM)
 *   3. Custom Email Webhook (EMAIL_WEBHOOK_URL, EMAIL_WEBHOOK_SECRET)
 *
 * In non-production environments without an external provider configured,
 * records explicit devMode status without pretending an external email was sent.
 * Never exposes raw reset tokens in API responses or production logs.
 */

const EMAIL_TIMEOUT_MS = 8000;

function isConfigured() {
  return Boolean(
    (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) ||
      (process.env.SENDGRID_API_KEY && process.env.SENDGRID_API_KEY.trim()) ||
      (process.env.EMAIL_WEBHOOK_URL && process.env.EMAIL_WEBHOOK_URL.trim())
  );
}

function buildResetLink(rawToken) {
  const configuredUrl = process.env.PASSWORD_RESET_URL && process.env.PASSWORD_RESET_URL.trim();
  const baseUrl = (configuredUrl || 'sahyan://reset-password').replace(/\/+$/, '');
  return `${baseUrl}?token=${encodeURIComponent(rawToken)}`;
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Dispatch a password reset email to a custom-auth user.
 * @param {Object} params
 * @param {string} params.to - Normalized recipient email
 * @param {string} params.name - Recipient display name
 * @param {string} params.rawToken - Raw reset token (never logged in production)
 * @param {Date} params.expiresAt - Expiration timestamp
 * @returns {Promise<{ delivered: boolean, accepted: boolean, provider: string, providerReference: string|null, devMode: boolean, retryable: boolean, error: string|null }>}
 */
async function sendPasswordResetEmail({ to, name, rawToken, expiresAt }) {
  const resetLink = buildResetLink(rawToken);
  const fromEmail = process.env.EMAIL_FROM || 'Sahyān Security <no-reply@sahyan.app>';
  const isProd = process.env.NODE_ENV === 'production';
  const subject = 'Reset your Sahyān account password';
  const expiryMinutes = Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000));
  const textBody = [
    `Hello ${name || 'Traveler'},`,
    '',
    'We received a request to reset the password for your Sahyān account.',
    `Open the link below within ${expiryMinutes} minutes to set a new password:`,
    resetLink,
    '',
    'If you did not request this change, you can safely ignore this email.',
  ].join('\n');

  // 1. Resend API
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
    try {
      const res = await fetchWithTimeout('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          subject,
          text: textBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) {
        return {
          delivered: false,
          accepted: true,
          provider: 'resend',
          providerReference: data.id,
          devMode: false,
          retryable: false,
          error: null,
        };
      }
      return {
        delivered: false,
        accepted: false,
        provider: 'resend',
        providerReference: null,
        devMode: false,
        retryable: res.status >= 500 || res.status === 429,
        error: data.message || `Resend returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        delivered: false,
        accepted: false,
        provider: 'resend',
        providerReference: null,
        devMode: false,
        retryable: true,
        error: err.name === 'AbortError' ? 'Email provider request timed out' : err.message,
      };
    }
  }

  // 2. SendGrid API
  if (process.env.SENDGRID_API_KEY && process.env.SENDGRID_API_KEY.trim()) {
    try {
      const res = await fetchWithTimeout('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.SENDGRID_API_KEY.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: fromEmail.includes('<') ? fromEmail.match(/<([^>]+)>/)?.[1] || 'no-reply@sahyan.app' : fromEmail },
          subject,
          content: [{ type: 'text/plain', value: textBody }],
        }),
      });
      if (res.ok) {
        return {
          delivered: false,
          accepted: true,
          provider: 'sendgrid',
          providerReference: res.headers.get('x-message-id') || null,
          devMode: false,
          retryable: false,
          error: null,
        };
      }
      return {
        delivered: false,
        accepted: false,
        provider: 'sendgrid',
        providerReference: null,
        devMode: false,
        retryable: res.status >= 500 || res.status === 429,
        error: `SendGrid returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        delivered: false,
        accepted: false,
        provider: 'sendgrid',
        providerReference: null,
        devMode: false,
        retryable: true,
        error: err.name === 'AbortError' ? 'Email provider request timed out' : err.message,
      };
    }
  }

  // 3. Custom Webhook Email Relay
  if (process.env.EMAIL_WEBHOOK_URL && process.env.EMAIL_WEBHOOK_URL.trim()) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (process.env.EMAIL_WEBHOOK_SECRET) {
        headers['x-webhook-secret'] = process.env.EMAIL_WEBHOOK_SECRET;
      }
      const res = await fetchWithTimeout(process.env.EMAIL_WEBHOOK_URL.trim(), {
        method: 'POST',
        headers,
        body: JSON.stringify({ to, subject, text: textBody, resetLink, expiresAt }),
      });
      if (res.ok) {
        return {
          delivered: false,
          accepted: true,
          provider: 'webhook',
          providerReference: null,
          devMode: false,
          retryable: false,
          error: null,
        };
      }
      return {
        delivered: false,
        accepted: false,
        provider: 'webhook',
        providerReference: null,
        devMode: false,
        retryable: res.status >= 500,
        error: `Email webhook returned HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        delivered: false,
        accepted: false,
        provider: 'webhook',
        providerReference: null,
        devMode: false,
        retryable: true,
        error: err.name === 'AbortError' ? 'Email webhook timed out' : err.message,
      };
    }
  }

  // 4. Fallback when no external email provider is configured
  if (!isProd) {
    console.log(`[EmailService DEV] Password reset requested for ${to}. Link generated (valid ${expiryMinutes}m).`);
    return {
      delivered: false,
      accepted: true,
      provider: 'console_dev',
      providerReference: null,
      devMode: true,
      retryable: false,
      error: null,
    };
  }

  return {
    delivered: false,
    accepted: false,
    provider: 'none',
    providerReference: null,
    devMode: false,
    retryable: false,
    error: 'No transactional email provider configured in production.',
  };
}

module.exports = {
  isConfigured,
  buildResetLink,
  sendPasswordResetEmail,
};
