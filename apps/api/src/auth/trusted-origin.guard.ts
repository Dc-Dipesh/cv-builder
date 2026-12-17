import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ApiException } from '../common/api.exception.js';
import { AppConfig } from '../config/config.module.js';

/**
 * CSRF protection for the routes that act on the refresh cookie alone. Browsers always send Origin
 * on cross-site POSTs, so a request from any other site is refused whatever the SameSite setting.
 */
@Injectable()
export class TrustedOriginGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const { origin } = context.switchToHttp().getRequest<Request>().headers;
    if (!origin || this.config.env.WEB_ORIGINS.includes(origin)) return true;
    throw ApiException.forbidden('Requests from this site are not allowed');
  }
}
