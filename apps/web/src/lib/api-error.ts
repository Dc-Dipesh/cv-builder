import { type ApiErrorBody, apiErrorSchema, type ErrorCode } from '@europass/shared';
import { isAxiosError } from 'axios';

/** Every failed request becomes one of these. `status` is null when no response arrived. */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    message: string,
    readonly status: number | null,
    readonly code: ErrorCode | 'NETWORK',
    readonly details: NonNullable<ApiErrorBody['details']> = [],
  ) {
    super(message);
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (isAxiosError(error) && error.response) {
      const body = apiErrorSchema.safeParse(error.response.data);
      if (body.success) {
        const { statusCode, code, message, details } = body.data;
        return new ApiError(message, statusCode, code as ErrorCode, details);
      }
      // The host answered instead of the API: it refused a large file, or the API is restarting.
      return new ApiError(
        error.response.status === 413
          ? 'That file is too large. Choose a smaller one.'
          : 'The server is not responding properly. Wait a moment and try again.',
        error.response.status,
        'INTERNAL',
      );
    }
    return new ApiError(
      'Cannot reach the server. Check your connection and try again.',
      null,
      'NETWORK',
    );
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
