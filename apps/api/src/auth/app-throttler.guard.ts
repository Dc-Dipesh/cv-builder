import { HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ERROR_CODES } from '@europass/shared';
import type { Request } from 'express';
import { ApiException } from '../common/api.exception.js';

/** Sign-in attempts are counted per address and email, so one person cannot lock out an office. */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(request: Request): Promise<string> {
    const ip = request.ip ?? 'unknown';
    const email = (request.body as { email?: unknown } | undefined)?.email;
    return request.path.endsWith('/auth/login') && typeof email === 'string'
      ? `${ip}|${email.trim().toLowerCase().slice(0, 254)}`
      : ip;
  }

  protected override async throwThrottlingException(): Promise<void> {
    throw new ApiException(
      HttpStatus.TOO_MANY_REQUESTS,
      ERROR_CODES.RATE_LIMITED,
      'Too many attempts. Wait a minute and try again.',
    );
  }
}
