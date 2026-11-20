import crypto from 'crypto';
import bcrypt from 'bcryptjs';

/**
 * Hash a plain text string using SHA-256 (producing a 64-character lowercase hex string).
 */
export function hashSha256(plainText) {
  return crypto.createHash('sha256').update(String(plainText)).digest('hex');
}

/**
 * Hash a plain text password using bcrypt (cost factor 10).
 */
export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), 10);
}

/**
 * Verify a plain text password against a stored hash (supporting both SHA-256 and bcrypt).
 */
export async function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false;

  // 1. Check SHA-256
  const sha256Candidate = hashSha256(plainPassword);
  if (sha256Candidate.toLowerCase() === storedHash.toLowerCase()) {
    return true;
  }

  // 2. Check bcrypt
  if (storedHash.startsWith('$2')) {
    try {
      return await bcrypt.compare(plainPassword, storedHash);
    } catch {
      return false;
    }
  }

  return false;
}
