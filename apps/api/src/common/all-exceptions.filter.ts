import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { type ApiErrorBody, ERROR_CODES, type ErrorCode } from '@europass/shared';
import type { Request, Response } from 'express';
import { ApiException } from './api.exception.js';

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: ERROR_CODES.UNAUTHENTICATED,
  [HttpStatus.FORBIDDEN]: ERROR_CODES.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ERROR_CODES.NOT_FOUND,
  [HttpStatus.CONFLICT]: ERROR_CODES.CONFLICT,
  [HttpStatus.TOO_MANY_REQUESTS]: ERROR_CODES.RATE_LIMITED,
};

/** Errors thrown by Express middleware (body parser) carry a 4xx status but are not HttpExceptions. */
function middlewareStatus(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Http');

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const body = this.toBody(error);
    if (body.statusCode >= 500) {
      const request = http.getRequest<Request>();
      this.logger.error(
        `${request.method} ${request.path} failed`,
        error instanceof Error ? error.stack : String(error),
      );
    }
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(body.statusCode).json(body);
  }

  private toBody(error: unknown): ApiErrorBody {
    if (error instanceof ApiException) return error.getResponse() as ApiErrorBody;

    const status = error instanceof HttpException ? error.getStatus() : middlewareStatus(error);
    if (status !== null && status < 500) {
      return {
        statusCode: status,
        code: CODE_BY_STATUS[status] ?? ERROR_CODES.VALIDATION_FAILED,
        message: (error as Error).message,
      };
    }
    return {
      statusCode: status ?? HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL,
      message: 'Something went wrong on our side. Please try again.',
    };
  }
}
