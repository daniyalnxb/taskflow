import morgan from 'morgan';
import { env } from '../config/env';

/**
 * Morgan formats:
 * 'dev'     — Colorized, concise. Good for development terminal.
 * 'combined' — Apache standard format. Good for production log aggregators.
 *
 * Example dev output:
 * POST /api/v1/auth/login 200 143.234 ms - 312
 * GET  /api/v1/tasks 401 2.112 ms - 89
 */
export const requestLogger = morgan(
  env.NODE_ENV === 'production' ? 'combined' : 'dev'
);