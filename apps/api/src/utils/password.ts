import bcrypt from 'bcryptjs';

/**
 * Why bcrypt specifically?
 *
 * bcrypt is a password hashing function designed to be SLOW.
 * That's not a bug — it's the feature.
 *
 * Fast hashes (MD5, SHA-256) let attackers try billions of
 * passwords per second. bcrypt's "cost factor" (12 here) means
 * each hash takes ~250ms. An attacker trying 1 billion passwords
 * would need 8 years instead of seconds.
 *
 * Cost factor 12 is the current industry standard.
 * Cost factor 10 is too fast. Cost factor 14 is too slow for login UX.
 */
const SALT_ROUNDS = 12;

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, SALT_ROUNDS);
}

export async function verifyPassword(
  plaintext: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}
