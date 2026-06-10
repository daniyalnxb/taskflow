import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './errors/errorHandler';
import { env } from './config/env';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth.routes';

export function createApp() {
  const app = express();

  // ─── Security Middleware ────────────────────────────────────────────────
  /**
   * helmet() sets ~15 security-related HTTP headers automatically:
   * - X-XSS-Protection
   * - X-Content-Type-Options: nosniff (prevents MIME sniffing)
   * - X-Frame-Options: DENY (prevents clickjacking)
   * - Strict-Transport-Security (forces HTTPS)
   * - And more.
   * One line prevents a class of common web vulnerabilities.
   */
  app.use(helmet());

  /**
   * CORS: Cross-Origin Resource Sharing
   * Your Next.js app runs on localhost:3000
   * Your API runs on localhost:3001
   * Browsers block cross-origin requests by default.
   * This configuration says: "Allow requests from the frontend only."
   *
   * credentials: true — required to send/receive cookies (refresh tokens)
   */
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  /**
   * Rate limiting: Maximum 100 requests per IP per 15 minutes globally.
   * We'll add a stricter limiter on auth routes (Day 2).
   *
   * Why? Prevents:
   * - DDoS attacks
   * - Brute force password attacks
   * - API scraping
   */
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true, // Return rate limit info in headers
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    },
  });
  app.use('/api', globalLimiter);

  // ─── Request Parsing ────────────────────────────────────────────────────
  /**
   * express.json() parses incoming JSON request bodies.
   * limit: '10kb' — prevents large payload attacks.
   * Without this, req.body would be undefined.
   */
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(cookieParser());

  // ─── Logging ────────────────────────────────────────────────────────────
  app.use(requestLogger);

  // ─── Routes ─────────────────────────────────────────────────────────────
  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authRouter);

  // 404 Handler — must come after all routes
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.path} not found`,
      },
    });
  });

  // ─── Error Handler ──────────────────────────────────────────────────────
  // MUST be last — Express identifies error handlers by 4 arguments
  app.use(errorHandler);

  return app;
}