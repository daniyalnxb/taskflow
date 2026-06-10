import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/password';
import { signAccessToken } from '../utils/jwt';
import { generateRefreshToken, hashRefreshToken } from '../utils/token';
import { AppErrors } from '../errors/AppError';
import type { RegisterInput, LoginInput } from '../schemas/auth.schema';

/**
 * How long refresh tokens live.
 * Stored as milliseconds for Date arithmetic.
 */
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface AuthResult {
  user: AuthUser;
  tokens: AuthTokens;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export class AuthService {
  /**
   * REGISTER
   *
   * Steps:
   * 1. Check email not already in use
   * 2. Hash the password
   * 3. Create the user
   * 4. Issue tokens
   */
  async register(input: RegisterInput): Promise<AuthResult> {
    // Step 1: Check for existing user
    // We check manually before insert so we can give a clear error.
    // The DB unique constraint is a safety net, not the primary check.
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw AppErrors.conflict('An account with this email already exists');
    }

    // Step 2: Hash password — NEVER store plaintext
    const passwordHash = await hashPassword(input.password);

    // Step 3: Create user
    const user = await prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
      },
    });

    // Step 4: Issue tokens
    const tokens = await this.issueTokens(user.id, user.email, user.name);

    return { user, tokens };
  }

  /**
   * LOGIN
   *
   * Steps:
   * 1. Find user by email
   * 2. Verify password
   * 3. Issue tokens
   *
   * SECURITY: We return the same error message whether the email
   * doesn't exist OR the password is wrong.
   * Why? If we say "email not found", an attacker can enumerate
   * which emails are registered. "Invalid credentials" reveals nothing.
   */
  async login(input: LoginInput): Promise<AuthResult> {
    // Step 1: Find user
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    // Step 2: Verify password
    // IMPORTANT: We call verifyPassword even if user is null.
    // Why? If we return early when user is null, the response is
    // faster than when the user exists (no bcrypt call).
    // An attacker can measure response times to detect valid emails.
    // By always calling bcrypt, we have consistent timing.
    const passwordValid = user
      ? await verifyPassword(input.password, user.passwordHash)
      : await verifyPassword(input.password, '$2b$12$invalidhashfortimingprotection');

    if (!user || !passwordValid) {
      throw AppErrors.unauthorized('Invalid email or password');
    }

    // Step 3: Issue tokens
    const tokens = await this.issueTokens(user.id, user.email, user.name);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
      tokens,
    };
  }

  /**
   * REFRESH
   *
   * This is refresh token rotation:
   * 1. Find the token in the database (by hash)
   * 2. Validate it (not expired, not revoked)
   * 3. Revoke the OLD token
   * 4. Issue a NEW token pair
   *
   * Why rotation? If a refresh token is stolen and used,
   * the legitimate user will next use their copy of the token
   * which has now been rotated. That use of the old token
   * signals theft — we can revoke ALL tokens for that user.
   */
  async refresh(rawToken: string): Promise<AuthTokens> {
    const tokenHash = hashRefreshToken(rawToken);

    // Step 1 & 2: Find and validate
    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!storedToken) {
      throw AppErrors.unauthorized('Invalid refresh token');
    }

    if (storedToken.revokedAt) {
      /**
       * REUSE DETECTION:
       * A revoked token was used again. This means either:
       * - Someone is using a stolen token
       * - There's a bug in the frontend
       *
       * Safest response: revoke ALL tokens for this user,
       * forcing a full re-login. This protects the account.
       */
      await prisma.refreshToken.updateMany({
        where: { userId: storedToken.userId },
        data: { revokedAt: new Date() },
      });

      throw AppErrors.unauthorized(
        'Refresh token reuse detected. Please log in again.'
      );
    }

    if (storedToken.expiresAt < new Date()) {
      throw AppErrors.unauthorized('Refresh token expired. Please log in again.');
    }

    // Step 3: Revoke the old token
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    // Step 4: Issue a fresh token pair
    const { user } = storedToken;
    return this.issueTokens(user.id, user.email, user.name);
  }

  /**
   * LOGOUT
   *
   * Revoke the refresh token.
   * The access token will naturally expire in ≤15 minutes.
   * We can't revoke JWTs — but 15 minutes is an acceptable window.
   */
  async logout(rawToken: string): Promise<void> {
    const tokenHash = hashRefreshToken(rawToken);

    await prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    });
    // We use updateMany (not update) so if the token doesn't exist,
    // we don't throw — logout should always "succeed" from the user's perspective
  }

  /**
   * GET CURRENT USER
   * Used by the /me endpoint to return the authenticated user's profile.
   */
  async getMe(userId: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
      },
    });

    if (!user) {
      throw AppErrors.notFound('User');
    }

    return user;
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Issues a new access + refresh token pair.
   * Stores the hashed refresh token in the database.
   * Called by register, login, and refresh.
   */
  private async issueTokens(
    userId: string,
    email: string,
    name: string
  ): Promise<AuthTokens> {
    // Generate access token (JWT)
    const { accessToken, expiresIn } = signAccessToken({
      sub: userId,
      email,
      name,
    });

    // Generate refresh token (random opaque string)
    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashRefreshToken(rawRefreshToken);

    // Store hashed refresh token
    await prisma.refreshToken.create({
      data: {
        tokenHash,
        userId,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken, // Return the RAW token to the client
      expiresIn,
    };
  }
}

// Export a singleton instance
export const authService = new AuthService();