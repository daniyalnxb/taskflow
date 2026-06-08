import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * Why this singleton pattern?
 *
 * PrismaClient maintains a connection pool to the database.
 * If you do `new PrismaClient()` in every file that needs it,
 * you create a new connection pool each time — quickly exhausting
 * the database's connection limit.
 *
 * One PrismaClient instance = one connection pool = correct.
 *
 * In development, Next.js hot-reloads modules, which would create
 * new instances on every save. The global trick prevents this.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}