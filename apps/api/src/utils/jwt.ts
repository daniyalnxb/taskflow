import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessTokenPayload {
  sub: string;   // "subject" — the user's ID. "sub" is JWT standard.
  email: string;
  name: string;
}

export interface TokenPair {
  accessToken: string;
  expiresIn: number; // seconds
}

/**
 * Why "sub" instead of "userId"?
 *
 * JWT has a standard set of "registered claim names":
 * sub (subject), iss (issuer), exp (expiration), iat (issued at), etc.
 * Using standard names means any JWT library in any language
 * can work with your tokens without custom configuration.
 *
 * "sub" = the entity the token is about = the user's ID.
 */
export function signAccessToken(payload: AccessTokenPayload): TokenPair {
  const expiresIn = 15 * 60; // 15 minutes in seconds

  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn,
    issuer: 'taskflow-api',   // Who created this token
    audience: 'taskflow-web', // Who should consume this token
  });

  return { accessToken, expiresIn };
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  /**
   * jwt.verify() throws if:
   * - Signature is invalid (token was tampered with)
   * - Token is expired
   * - Issuer or audience don't match
   *
   * We let it throw — the calling code (middleware) catches it
   * and converts it to a 401 response.
   */
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'taskflow-api',
    audience: 'taskflow-web',
  });

  return payload as AccessTokenPayload;
}
