/**
 * Token utility for Authentication & Authorization
 * Generates and verifies HMAC-SHA256 JWT tokens using Node.js built-in crypto.
 */

const crypto = require('crypto');

const TOKEN_SECRET = process.env.JWT_SECRET || 'alumni-portal-secure-token-secret-2026';

/**
 * Generates a signed Bearer token
 * @param {object} payload - Token payload (userId, email, role, etc.)
 * @param {number} expiresInSeconds - Expiration time in seconds (default: 24 hours)
 * @returns {string} Signed token
 */
function generateToken(payload = {}, expiresInSeconds = 86400) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds
  };

  const toB64Url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const headerB64 = toB64Url(header);
  const payloadB64 = toB64Url(fullPayload);

  const signature = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');

  return `${headerB64}.${payloadB64}.${signature}`;
}

/**
 * Verifies a token and extracts its payload.
 * Returns null if token is invalid or expired.
 * @param {string} token
 * @returns {object|null}
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;

  // Strip 'Bearer ' if present
  const cleanToken = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signature] = parts;

  try {
    const expectedSig = crypto
      .createHmac('sha256', TOKEN_SECRET)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSig);
    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return null; // Expired
    }

    return payload;
  } catch (err) {
    return null;
  }
}

module.exports = {
  generateToken,
  verifyToken
};
