import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/authenticate';
import { registerSchema, loginSchema, refreshSchema } from '../schemas/auth.schema';
import rateLimit from 'express-rate-limit';

/**
 * Strict rate limiter for auth endpoints.
 *
 * Global limiter: 100 requests per 15 minutes.
 * Auth limiter: 10 requests per 15 minutes.
 *
 * Why stricter for auth? These endpoints are the target of:
 * - Credential stuffing (trying leaked username/password pairs)
 * - Brute force attacks (trying many passwords for one account)
 *
 * 10 attempts per 15 minutes makes both attacks impractical.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please try again in 15 minutes.',
    },
  },
});

export const authRouter = Router();

/**
 * Read each route definition as a pipeline:
 *
 * POST /register:
 *   1. authLimiter   — is this IP making too many requests?
 *   2. validate(...)  — is the request body valid?
 *   3. register       — execute the business logic
 *
 * GET /me:
 *   1. authenticate  — is this a valid logged-in user?
 *   2. getMe         — return their profile
 */
authRouter.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  authController.register
);

authRouter.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  authController.login
);

authRouter.post(
  '/refresh',
  validate(refreshSchema),
  authController.refresh
);

authRouter.post(
  '/logout',
  authController.logout
);

authRouter.get(
  '/me',
  authenticate,
  authController.getMe
);
