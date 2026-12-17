import { HttpException, HttpStatus } from '@nestjs/common';
import { type ApiErrorBody, ERROR_CODES, type ErrorCode } from '@europass/shared';

/** Every deliberate API error. The body always has the shape of ApiErrorBody. */
export class ApiException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ApiErrorBody['details'],
  ) {
    super({ statusCode: status, code, message, details } satisfies ApiErrorBody, status);
  }

  static notFound(what: string): ApiException {
    return new ApiException(HttpStatus.NOT_FOUND, ERROR_CODES.NOT_FOUND, `${what} not found`);
  }

  static conflict(message: string, code: ErrorCode = ERROR_CODES.CONFLICT): ApiException {
    return new ApiException(HttpStatus.CONFLICT, code, message);
  }

  static forbidden(message: string, code: ErrorCode = ERROR_CODES.FORBIDDEN): ApiException {
    return new ApiException(HttpStatus.FORBIDDEN, code, message);
  }

  static unauthenticated(message = 'Sign in to continue'): ApiException {
    return new ApiException(HttpStatus.UNAUTHORIZED, ERROR_CODES.UNAUTHENTICATED, message);
  }

  static invalid(details: NonNullable<ApiErrorBody['details']>, message?: string): ApiException {
    return new ApiException(
      HttpStatus.BAD_REQUEST,
      ERROR_CODES.VALIDATION_FAILED,
      message ?? details[0]?.message ?? 'The request is not valid',
      details,
    );
  }
}
