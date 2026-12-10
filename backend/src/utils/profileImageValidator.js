/**
 * Server-side Profile Image & Avatar Validator for Sahyān.
 *
 * Enforces strict format, MIME type, magic-byte signature, and decoded payload size
 * validation on profile images. Rejects SVG/HTML payloads, malformed Base64,
 * spoofed headers, and oversized images.
 */

const MAX_DECODED_BYTES = 2 * 1024 * 1024; // 2 MB max decoded avatar image

function hasValidMagicBytes(mime, buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return false;

  if (mime === 'jpeg' || mime === 'jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }

  if (mime === 'png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }

  if (mime === 'webp') {
    return (
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  );
}

/**
 * Validate incoming profile image string.
 * @param {unknown} rawValue
 * @returns {{ valid: boolean, value?: string, error?: string }}
 */
function validateProfileImage(rawValue) {
  if (typeof rawValue !== 'string') {
    return { valid: false, error: 'Profile image must be a string' };
  }

  const trimmed = rawValue.trim();

  // Empty string clears the avatar
  if (trimmed === '') {
    return { valid: true, value: '' };
  }

  // Approved local preset asset path
  if (trimmed.startsWith('assets/avatars/')) {
    if (trimmed.includes('..') || !/\.(png|jpe?g|webp)$/i.test(trimmed)) {
      return { valid: false, error: 'Invalid preset avatar path' };
    }
    return { valid: true, value: trimmed };
  }

  // Base64 Data URI (strictly JPEG, PNG, or WebP)
  if (trimmed.startsWith('data:')) {
    const match = trimmed.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) {
      return {
        valid: false,
        error: 'Unsupported image format. Only Base64 JPEG, PNG, and WebP images are permitted.',
      };
    }

    const mime = match[1].toLowerCase();
    const base64Payload = match[2].replace(/\s+/g, '');

    let decoded;
    try {
      decoded = Buffer.from(base64Payload, 'base64');
    } catch {
      return { valid: false, error: 'Malformed Base64 image data' };
    }

    if (!decoded || decoded.length === 0) {
      return { valid: false, error: 'Empty Base64 image payload' };
    }

    if (decoded.length > MAX_DECODED_BYTES) {
      return {
        valid: false,
        error: 'Profile image exceeds maximum decoded size of 2 MB',
      };
    }

    if (!hasValidMagicBytes(mime, decoded)) {
      return {
        valid: false,
        error: 'Image file signature does not match declared MIME type',
      };
    }

    return { valid: true, value: `data:image/${mime};base64,${base64Payload}` };
  }

  // HTTPS remote URL (for preset avatars / CDNs)
  if (trimmed.startsWith('https://')) {
    if (trimmed.length > 2048) {
      return { valid: false, error: 'Profile image URL is too long' };
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) {
        return { valid: false, error: 'Profile image URL host is not permitted' };
      }
      return { valid: true, value: trimmed };
    } catch {
      return { valid: false, error: 'Invalid profile image URL' };
    }
  }

  return {
    valid: false,
    error: 'Invalid profile image. Provide a valid JPEG/PNG/WebP image or approved avatar.',
  };
}

module.exports = {
  MAX_DECODED_BYTES,
  validateProfileImage,
};
