import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES } from '@europass/shared';
import { ApiException } from '../common/api.exception.js';
import { PrismaService } from '../database/prisma.service.js';
import { ALLOW_PENDING_PASSWORD_KEY, type AuthenticatedRequest, PUBLIC_KEY } from './auth-user.js';
import { TokensService } from './tokens.service.js';

/**
 * Registered globally, so a new route is protected unless it is marked @Public().
 * Role and status come from the database, never from the token, so changes apply at once.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.hasFlag(context, PUBLIC_KEY)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw ApiException.unauthenticated();

    const payload = await this.tokens.verifyAccessToken(token);
    if (!payload) throw ApiException.unauthenticated('Your session has expired');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });
    if (!user?.isActive || user.tokenVersion !== payload.ver) {
      throw ApiException.unauthenticated('Your session has ended. Sign in again.');
    }
    if (user.mustChangePassword && !this.hasFlag(context, ALLOW_PENDING_PASSWORD_KEY)) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.PASSWORD_CHANGE_REQUIRED,
        'Choose a new password before continuing',
      );
    }
    request.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      mustChangePassword: user.mustChangePassword,
    };
    return true;
  }

  private hasFlag(context: ExecutionContext, key: string): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(key, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }
}
