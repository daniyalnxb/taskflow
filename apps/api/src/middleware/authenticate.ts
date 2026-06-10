import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, AccessTokenPayload } from '../utils/jwt';
import { AppErrors } from '../errors/AppError';

/**
 * Extend Express's Request type to include our user payload.
 * After authenticate() runs, req.user is available in controllers.
 *
 * This is TypeScript declaration merging — we're adding a property
 * to an existing interface from a third-party library.
 */
declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

/**
 * authenticate middleware
 *
 * Reads the Authorization header, verifies the JWT,
 * and attaches the payload to req.user.
 *
 * Expected header format:
 *   Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *
 * If the token is missing or invalid: throws 401.
 * If valid: calls next() and the controller proceeds.
 */
export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw AppErrors.unauthorized('Authorization header is missing');
    }

    // Header format: "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw AppErrors.unauthorized('Authorization header format must be: Bearer <token>');
    }

    const token = parts[1];

    // Verify the JWT — throws if invalid or expired
    const payload = verifyAccessToken(token);

    // Attach user info to the request object
    // Now every subsequent middleware and controller can read req.user
    req.user = payload;

    next();
  } catch (error) {
    // jwt.verify() throws JsonWebTokenError or TokenExpiredError
    // We convert both to a clean 401
    if (error instanceof Error && error.name === 'TokenExpiredError') {
      next(AppErrors.unauthorized('Access token has expired'));
      return;
    }
    if (error instanceof Error && error.name === 'JsonWebTokenError') {
      next(AppErrors.unauthorized('Invalid access token'));
      return;
    }
    next(error);
  }
}
