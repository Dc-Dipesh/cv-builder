import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleName } from '@europass/shared';
import type { AuthenticatedRequest } from '../auth/auth-user.js';
import { ApiException } from '../common/api.exception.js';
import { ROLES_KEY } from './roles.decorator.js';

/** Runs after JwtAuthGuard. The role it checks was read from the database for this request. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<RoleName[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed) return true;
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (user && allowed.includes(user.role)) return true;
    throw ApiException.forbidden('Your account does not have access to this');
  }
}
