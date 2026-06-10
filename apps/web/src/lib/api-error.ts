import { AxiosError } from 'axios';
import type { ApiError } from '@taskflow/shared';

/**
 * Extracts a human-readable message from any error type.
 *
 * The Axios error structure for a 4xx/5xx response is:
 *   error.response.data = { success: false, error: { message: "..." } }
 *
 * This function safely navigates that structure regardless of
 * whether the error is an Axios error, a plain Error, or unknown.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (error instanceof AxiosError) {
    // Our API error envelope lives at error.response.data
    const data = error.response?.data as ApiError | undefined;
    if (data?.error?.message) {
      return data.error.message;
    }

    // Network error (no response at all — server unreachable)
    if (!error.response) {
      return 'Cannot reach the server. Check your connection.';
    }
  }

  // Plain JS Error
  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}

/**
 * Returns field-level validation details if the server returned them.
 * Used to map server validation errors back onto form fields.
 */
export function getApiValidationDetails(
  error: unknown
): Array<{ field: string; message: string }> {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiError | undefined;
    return data?.error?.details ?? [];
  }
  return [];
}
