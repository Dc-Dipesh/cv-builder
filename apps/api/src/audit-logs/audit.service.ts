import { Injectable } from '@nestjs/common';
import type { AuditAction, AuditLog, ListAuditLogsQuery, Paginated } from '@europass/shared';
import { AppConfig } from '../config/config.module.js';
import { type Db, PrismaService } from '../database/prisma.service.js';
import { containsPattern, toNumber, whereAll } from '../database/sql.js';
import { Prisma } from '../generated/prisma/client.js';

type EntityType = 'User' | 'Cv' | 'CvTemplate' | 'CvCharge' | 'Payment' | 'PricingSetting';

export interface AuditEntry {
  action: AuditAction;
  actorId?: string | null;
  entity?: { type: EntityType; id: string };
  /** One readable sentence. Must never contain passwords or tokens. */
  summary: string;
  metadata?: Prisma.InputJsonObject;
  ip?: string | null;
}

interface AuditRow {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string;
  ip: string | null;
  created_at: Date;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
}

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Pass the surrounding transaction so the log and the change it describes commit together. */
  async record(entry: AuditEntry, db: Db = this.prisma): Promise<void> {
    await db.auditLog.create({
      data: {
        action: entry.action,
        actorId: entry.actorId ?? null,
        entityType: entry.entity?.type ?? null,
        entityId: entry.entity?.id ?? null,
        summary: entry.summary.slice(0, 500),
        metadata: entry.metadata,
        ip: entry.ip ?? null,
      },
    });
  }

  async list(query: ListAuditLogsQuery): Promise<Paginated<AuditLog>> {
    const zone = this.config.env.REPORT_TIMEZONE;
    const conditions: Prisma.Sql[] = [];
    if (query.action) conditions.push(Prisma.sql`a.action = ${query.action}`);
    if (query.from) {
      conditions.push(
        Prisma.sql`a.created_at >= (${query.from}::date)::timestamp AT TIME ZONE ${zone}`,
      );
    }
    if (query.to) {
      conditions.push(
        Prisma.sql`a.created_at < (${query.to}::date + 1)::timestamp AT TIME ZONE ${zone}`,
      );
    }
    if (query.search) {
      const pattern = containsPattern(query.search);
      conditions.push(
        Prisma.sql`(a.summary ILIKE ${pattern} OR u.full_name ILIKE ${pattern} OR u.email ILIKE ${pattern})`,
      );
    }
    const from = Prisma.sql`FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ${whereAll(conditions)}`;

    const [rows, [count]] = await Promise.all([
      this.prisma.$queryRaw<AuditRow[]>`
        SELECT a.id, a.action, a.entity_type, a.entity_id, a.summary, a.ip, a.created_at,
               u.id AS actor_id, u.full_name AS actor_name, u.email AS actor_email
        ${from}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`SELECT COUNT(*) AS total ${from}`,
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        actor: row.actor_id
          ? { id: row.actor_id, fullName: row.actor_name ?? '', email: row.actor_email ?? '' }
          : null,
        entityType: row.entity_type,
        entityId: row.entity_id,
        summary: row.summary,
        ip: row.ip,
        createdAt: row.created_at.toISOString(),
      })),
      total: toNumber(count?.total),
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
