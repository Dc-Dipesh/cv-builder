import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type ChangePasswordInput,
  ERROR_CODES,
  type LoginInput,
  type Session,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import { ApiException } from '../common/api.exception.js';
import { AppConfig } from '../config/config.module.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from './auth-user.js';
import { PasswordService } from './password.service.js';
import { type ClientInfo, TokensService } from './tokens.service.js';

export interface SessionWithCookie {
  session: Session;
  refreshToken: string;
}

type UserWithRole = Prisma.UserGetPayload<{ include: { role: true } }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  async login(input: LoginInput, client: ClientInfo): Promise<SessionWithCookie> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: { role: true },
    });
    const matches = await this.passwords.matches(user?.passwordHash ?? null, input.password);
    if (!user || !matches) {
      if (user) {
        await this.audit.record({
          action: 'auth.login_failed',
          entity: { type: 'User', id: user.id },
          summary: `Wrong password for ${user.email}`,
          ip: client.ip,
        });
      }
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.INVALID_CREDENTIALS,
        'Email or password is incorrect',
      );
    }
    if (!user.isActive) {
      throw ApiException.forbidden(
        'This account is deactivated. Contact your administrator.',
        ERROR_CODES.ACCOUNT_INACTIVE,
      );
    }
    const refreshToken = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
      await this.audit.record(
        {
          action: 'auth.login',
          actorId: user.id,
          entity: { type: 'User', id: user.id },
          summary: 'Signed in',
          ip: client.ip,
        },
        tx,
      );
      return this.tokens.startSession(user.id, client, tx);
    });
    return { session: await this.toSession(user), refreshToken };
  }

  async refresh(token: string | undefined, client: ClientInfo): Promise<SessionWithCookie> {
    const rotated = token ? await this.tokens.rotate(token, client) : null;
    const user = rotated
      ? await this.prisma.user.findUnique({
          where: { id: rotated.userId },
          include: { role: true },
        })
      : null;
    if (!rotated || !user?.isActive) throw ApiException.unauthenticated();
    return { session: await this.toSession(user), refreshToken: rotated.refreshToken };
  }

  async logout(token: string | undefined, ip: string | null): Promise<void> {
    const userId = token ? await this.tokens.endSession(token) : null;
    if (!userId) return;
    await this.audit.record({
      action: 'auth.logout',
      actorId: userId,
      entity: { type: 'User', id: userId },
      summary: 'Signed out',
      ip,
    });
  }

  /** Signs the account out everywhere and returns a fresh session for the current device. */
  async changePassword(
    actor: AuthUser,
    input: ChangePasswordInput,
    client: ClientInfo,
  ): Promise<SessionWithCookie> {
    const { passwordHash } = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { passwordHash: true },
    });
    if (!(await this.passwords.matches(passwordHash, input.currentPassword))) {
      throw ApiException.invalid([
        { path: 'currentPassword', message: 'Your current password is incorrect' },
      ]);
    }
    const newHash = await this.passwords.hash(input.newPassword);
    const { user, refreshToken } = await this.prisma.$transaction(async (tx) => {
      await this.tokens.endAllSessions(actor.id, tx);
      const updated = await tx.user.update({
        where: { id: actor.id },
        data: {
          passwordHash: newHash,
          mustChangePassword: false,
          tokenVersion: { increment: 1 },
        },
        include: { role: true },
      });
      await this.audit.record(
        {
          action: 'auth.password_changed',
          actorId: actor.id,
          entity: { type: 'User', id: actor.id },
          summary: `${actor.fullName} changed their password`,
          ip: client.ip,
        },
        tx,
      );
      return {
        user: updated,
        refreshToken: await this.tokens.startSession(actor.id, client, tx),
      };
    });
    return { session: await this.toSession(user), refreshToken };
  }

  private async toSession(user: UserWithRole): Promise<Session> {
    return {
      accessToken: await this.tokens.signAccessToken(user),
      expiresIn: this.config.env.JWT_ACCESS_TTL_SECONDS,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }
}
