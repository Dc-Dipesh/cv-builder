import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuditService } from '../audit-logs/audit.service.js';
import { AppConfig } from '../config/config.module.js';
import { type Db, PrismaService } from '../database/prisma.service.js';

export interface AccessTokenPayload {
  sub: string;
  /** The user's tokenVersion when issued. A later password change or deactivation outdates it. */
  ver: number;
}

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

/**
 * Two tabs can refresh at the same moment with the same cookie. Within this window the second one is
 * treated as that race; after it, a repeated token means it was stolen.
 */
export const ROTATION_GRACE_MS = 10_000;

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly audit: AuditService,
  ) {}

  signAccessToken(user: { id: string; tokenVersion: number }): Promise<string> {
    const payload: AccessTokenPayload = { sub: user.id, ver: user.tokenVersion };
    return this.jwt.signAsync(payload);
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
    try {
      return await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      return null;
    }
  }

  async startSession(userId: string, client: ClientInfo, db: Db = this.prisma): Promise<string> {
    await db.refreshToken.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
    return this.issue(userId, randomUUID(), client, db);
  }

  /** Swaps a refresh token for a new one. Returns null when the session is over. */
  async rotate(
    token: string,
    client: ClientInfo,
  ): Promise<{ userId: string; refreshToken: string } | null> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.refreshToken.findUnique({ where: { tokenHash: digest(token) } });
      const now = new Date();
      if (!current || current.revokedAt || current.expiresAt <= now) return null;

      const { count } = await tx.refreshToken.updateMany({
        where: { id: current.id, rotatedAt: null },
        data: { rotatedAt: now },
      });
      const isLateReuse =
        count === 0 &&
        current.rotatedAt !== null &&
        now.getTime() - current.rotatedAt.getTime() > ROTATION_GRACE_MS;
      if (isLateReuse) {
        await tx.refreshToken.updateMany({
          where: { familyId: current.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        await this.audit.record(
          {
            action: 'auth.token_reuse',
            actorId: current.userId,
            entity: { type: 'User', id: current.userId },
            summary: 'An old refresh token was used again, so that session was ended',
            ip: client.ip,
          },
          tx,
        );
        return null;
      }
      const refreshToken = await this.issue(current.userId, current.familyId, client, tx);
      return { userId: current.userId, refreshToken };
    });
  }

  /** Ends the session a refresh token belongs to. Returns its user, if the session was live. */
  async endSession(token: string): Promise<string | null> {
    const current = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: digest(token) },
      select: { familyId: true, userId: true, revokedAt: true },
    });
    if (!current || current.revokedAt) return null;
    await this.prisma.refreshToken.updateMany({
      where: { familyId: current.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return current.userId;
  }

  async endAllSessions(userId: string, db: Db): Promise<void> {
    await db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issue(
    userId: string,
    familyId: string,
    client: ClientInfo,
    db: Db,
  ): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const lifetimeMs = this.config.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000;
    await db.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: digest(token),
        expiresAt: new Date(Date.now() + lifetimeMs),
        ip: client.ip,
        userAgent: client.userAgent?.slice(0, 300) ?? null,
      },
    });
    return token;
  }
}
