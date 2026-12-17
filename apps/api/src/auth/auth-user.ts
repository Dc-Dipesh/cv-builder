import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { SessionUser } from '@europass/shared';
import type { Request } from 'express';

/** The signed-in account, loaded from the database on every request. */
export type AuthUser = SessionUser;

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!user) throw new Error('CurrentUser used on a route without authentication');
  return user;
});

export const ClientIp = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<Request>().ip ?? null;
});

export const PUBLIC_KEY = 'isPublic';
/** Opts a route out of authentication. Everything is protected unless marked with this. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

export const ALLOW_PENDING_PASSWORD_KEY = 'allowPendingPassword';
/** Keeps a route usable while the account still has to replace a temporary password. */
export const AllowPendingPasswordChange = () => SetMetadata(ALLOW_PENDING_PASSWORD_KEY, true);
