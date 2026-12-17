import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type CreateUserInput,
  ERROR_CODES,
  type ListUsersQuery,
  type Paginated,
  type ResetPasswordInput,
  type UpdateUserInput,
  type User,
  type UserListItem,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PasswordService } from '../auth/password.service.js';
import { TokensService } from '../auth/tokens.service.js';
import { ApiException } from '../common/api.exception.js';
import { type AccountTotalsRow, accountTotals } from '../database/account-totals.js';
import { type Db, PrismaService } from '../database/prisma.service.js';
import { containsPattern, toNumber, whereAll } from '../database/sql.js';
import { Prisma } from '../generated/prisma/client.js';
import { RolesService } from '../roles/roles.service.js';

type UserRow = Prisma.UserGetPayload<{ include: { role: true } }>;

const toUser = (row: UserRow): User => ({
  id: row.id,
  email: row.email,
  fullName: row.fullName,
  phone: row.phone,
  role: row.role.name,
  isActive: row.isActive,
  mustChangePassword: row.mustChangePassword,
  lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

const SORTS: Record<ListUsersQuery['sort'], Prisma.Sql> = {
  newest: Prisma.sql`u.created_at DESC`,
  name: Prisma.sql`LOWER(u.full_name)`,
  outstanding: Prisma.sql`${accountTotals.outstanding} DESC`,
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roles: RolesService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ListUsersQuery): Promise<Paginated<UserListItem>> {
    const conditions: Prisma.Sql[] = [];
    if (query.search) {
      const pattern = containsPattern(query.search);
      conditions.push(
        Prisma.sql`(u.full_name ILIKE ${pattern} OR u.email ILIKE ${pattern} OR u.phone ILIKE ${pattern})`,
      );
    }
    if (query.role) conditions.push(Prisma.sql`r.name::text = ${query.role}`);
    if (query.status) conditions.push(Prisma.sql`u.is_active = ${query.status === 'active'}`);
    const where = whereAll(conditions);

    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<AccountTotalsRow[]>`
        SELECT ${accountTotals.columns} ${accountTotals.from} ${where}
        ORDER BY ${SORTS[query.sort]}, u.id DESC
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total ${accountTotals.from} ${where}`,
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: row.role,
        isActive: row.is_active,
        mustChangePassword: row.must_change_password,
        lastLoginAt: row.last_login_at?.toISOString() ?? null,
        createdAt: row.created_at.toISOString(),
        cvCount: toNumber(row.cv_count),
        downloadedCvCount: toNumber(row.downloaded_count),
        outstandingMinor: toNumber(row.outstanding),
      })),
      total: toNumber(count?.total),
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(id: string): Promise<User> {
    return toUser(await this.require(id, this.prisma));
  }

  async create(actor: AuthUser, input: CreateUserInput, ip: string | null): Promise<User> {
    const passwordHash = await this.passwords.hash(input.password);
    return this.withUniqueEmail(() =>
      this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            fullName: input.fullName,
            phone: input.phone || null,
            passwordHash,
            mustChangePassword: input.mustChangePassword,
            roleId: await this.roles.idOf(input.role, tx),
            createdById: actor.id,
          },
          include: { role: true },
        });
        await this.audit.record(
          {
            action: 'user.created',
            actorId: actor.id,
            entity: { type: 'User', id: user.id },
            summary: `Created ${input.role === 'ADMIN' ? 'administrator' : 'user'} ${user.fullName} (${user.email})`,
            ip,
          },
          tx,
        );
        return toUser(user);
      }),
    );
  }

  async update(
    actor: AuthUser,
    id: string,
    input: UpdateUserInput,
    ip: string | null,
  ): Promise<User> {
    return this.withUniqueEmail(() =>
      this.prisma.$transaction(async (tx) => {
        const current = await this.require(id, tx);
        const changesRole = input.role !== undefined && input.role !== current.role.name;
        if (changesRole) {
          if (id === actor.id) throw ApiException.conflict('You cannot change your own role');
          if (current.role.name === 'ADMIN') await this.roles.assertAnotherActiveAdmin(id, tx);
        }
        const user = await tx.user.update({
          where: { id },
          data: {
            email: input.email,
            fullName: input.fullName,
            phone: input.phone === undefined ? undefined : input.phone || null,
            roleId: input.role && (await this.roles.idOf(input.role, tx)),
          },
          include: { role: true },
        });
        const changed = (['fullName', 'email', 'phone'] as const).filter(
          (field) => user[field] !== current[field],
        );
        const changedFields = [...changed, ...(changesRole ? ['role'] : [])];
        if (changedFields.length > 0) {
          await this.audit.record(
            {
              action: 'user.updated',
              actorId: actor.id,
              entity: { type: 'User', id },
              summary: `Edited ${user.fullName} (${changedFields.join(', ')})`,
              metadata: { changedFields, ...(changesRole && { newRole: user.role.name }) },
              ip,
            },
            tx,
          );
        }
        return toUser(user);
      }),
    );
  }

  /** Deactivating ends every session at once. The person's CVs and billing history stay. */
  async setStatus(
    actor: AuthUser,
    id: string,
    isActive: boolean,
    ip: string | null,
  ): Promise<User> {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.require(id, tx);
      if (current.isActive === isActive) return toUser(current);
      if (!isActive) {
        if (id === actor.id) throw ApiException.conflict('You cannot deactivate your own account');
        if (current.role.name === 'ADMIN') await this.roles.assertAnotherActiveAdmin(id, tx);
        await this.tokens.endAllSessions(id, tx);
      }
      const user = await tx.user.update({
        where: { id },
        data: { isActive, ...(!isActive && { tokenVersion: { increment: 1 } }) },
        include: { role: true },
      });
      await this.audit.record(
        {
          action: isActive ? 'user.activated' : 'user.deactivated',
          actorId: actor.id,
          entity: { type: 'User', id },
          summary: `${isActive ? 'Activated' : 'Deactivated'} ${user.fullName} (${user.email})`,
          ip,
        },
        tx,
      );
      return toUser(user);
    });
  }

  async resetPassword(
    actor: AuthUser,
    id: string,
    input: ResetPasswordInput,
    ip: string | null,
  ): Promise<void> {
    if (id === actor.id) {
      throw ApiException.conflict('Change your own password from your account page');
    }
    const passwordHash = await this.passwords.hash(input.password);
    await this.prisma.$transaction(async (tx) => {
      const user = await this.require(id, tx);
      await this.tokens.endAllSessions(id, tx);
      await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          mustChangePassword: input.mustChangePassword,
          tokenVersion: { increment: 1 },
        },
      });
      await this.audit.record(
        {
          action: 'user.password_reset',
          actorId: actor.id,
          entity: { type: 'User', id },
          summary: `Reset the password of ${user.fullName} (${user.email})`,
          ip,
        },
        tx,
      );
    });
  }

  private async require(id: string, db: Db): Promise<UserRow> {
    const user = await db.user.findUnique({ where: { id }, include: { role: true } });
    if (!user) throw ApiException.notFound('User');
    return user;
  }

  private async withUniqueEmail<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ERROR_CODES.CONFLICT,
          'Another account already uses this email',
          [{ path: 'email', message: 'Another account already uses this email' }],
        );
      }
      throw error;
    }
  }
}
