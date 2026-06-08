/**
 * AppError: Represents expected, operational errors.
 *
 * The key distinction in backend error handling:
 *
 * OPERATIONAL ERRORS: Expected failures. User sent bad input.
 * Resource not found. Validation failed. These are normal — return
 * a clean HTTP error response.
 *
 * PROGRAMMER ERRORS: Bugs. Null pointer. Wrong type. Unexpected DB failure.
 * These should crash loudly (or at minimum, log with full stack trace)
 * because they need to be fixed, not handled gracefully.
 *
 * AppError represents operational errors.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: string,
    details?: unknown
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    this.details = details;

    // Maintains proper prototype chain for instanceof checks
    Object.setPrototypeOf(this, AppError.prototype);

    // Captures stack trace (V8 optimization)
    Error.captureStackTrace(this, this.constructor);
  }
}

// Pre-built error factories — use these instead of raw AppError
export const AppErrors = {
  notFound: (resource: string) =>
    new AppError(`${resource} not found`, 404, 'NOT_FOUND'),

  unauthorized: (message = 'Authentication required') =>
    new AppError(message, 401, 'UNAUTHORIZED'),

  forbidden: (message = 'You do not have permission to perform this action') =>
    new AppError(message, 403, 'FORBIDDEN'),

  validationError: (details: unknown) =>
    new AppError('Validation failed', 400, 'VALIDATION_ERROR', details),

  conflict: (message: string) =>
    new AppError(message, 409, 'CONFLICT'),

  internalError: (message = 'An unexpected error occurred') =>
    new AppError(message, 500, 'INTERNAL_ERROR'),
};