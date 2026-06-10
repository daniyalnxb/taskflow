import crypto from 'crypto';

/**
 * Generate a cryptographically secure random token.
 *
 * crypto.randomBytes() uses the OS's secure random number generator.
 * This is NOT Math.random() — that's predictable and insecure.
 *
 * 32 bytes = 256 bits of entropy = practically unguessable.
 * hex encoding = 64-character string.
 */
export function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash the refresh token for storage.
 *
 * We use SHA-256 here (not bcrypt) because:
 * - Refresh tokens are already 256 bits of entropy (unguessable)
 * - bcrypt's slowness protects PASSWORDS because humans choose
 *   predictable passwords. Random tokens don't need that protection.
 * - SHA-256 is fast, which is fine here.
 */
export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
