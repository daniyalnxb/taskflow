import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from './AppError';
import { env } from '../config/env';

/**
 * Global error handler middleware.
 * Express identifies error handlers by their 4-argument signature: (err, req, res, next)
 * This MUST be registered LAST in your Express app, after all routes.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction // Required by Express even if unused
): void {
  // Case 1: Operational error — expected, clean response
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && { details: err.details }),
      },
    });
    return;
  }

  // Case 2: Zod validation error — from request body validation
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details,
      },
    });
    return;
  }

  // Case 3: Prisma errors — database constraint violations, etc.
  // We'll expand this in Day 3 when we add Prisma operations
  if (isprismaError(err)) {
    handlePrismaError(err, res);
    return;
  }

  // Case 4: Unknown error — programmer error or unexpected failure
  // Log the full error — this needs to be investigated
  console.error('UNHANDLED ERROR:', err);

  // In production: don't leak error details to the client
  // In development: show the error for easier debugging
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message:
        env.NODE_ENV === 'development'
          ? (err as Error)?.message ?? 'Unknown error'
          : 'An unexpected error occurred',
    },
  });
}

// Type guard for Prisma errors
function isprismaError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string' &&
    (err as { code: string }).code.startsWith('P')
  );
}

function handlePrismaError(
  err: { code: string; meta?: unknown },
  res: Response
): void {
  // P2002: Unique constraint violation
  if (err.code === 'P2002') {
    const meta = err.meta as { target?: string[] } | undefined;
    const fields = meta?.target?.join(', ') ?? 'field';
    res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: `A record with this ${fields} already exists`,
      },
    });
    return;
  }

  // P2025: Record not found
  if (err.code === 'P2025') {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Record not found',
      },
    });
    return;
  }

  // Other Prisma errors
  console.error('PRISMA ERROR:', err);
  res.status(500).json({
    success: false,
    error: {
      code: 'DATABASE_ERROR',
      message: 'A database error occurred',
    },
  });
}