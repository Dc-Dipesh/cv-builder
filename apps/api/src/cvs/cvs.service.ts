import { Injectable, Logger } from '@nestjs/common';
import {
  type AdminCvGroup,
  type AdminListCvsQuery,
  candidateName,
  type CreateCvInput,
  type CvData,
  type CvDetail,
  type CvSummary,
  type DeleteCvResult,
  emptyCvData,
  ERROR_CODES,
  type ListCvsQuery,
  type Paginated,
  type UpdateCvInput,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { BillingService } from '../billing/billing.service.js';
import { ApiException } from '../common/api.exception.js';
import { CvTemplatesService, toTemplateDto } from '../cv-templates/cv-templates.service.js';
import { PrismaService } from '../database/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ObjectStorage } from '../storage/object-storage.js';

/** How many CVs an admin group carries. The user's own page lists all of them. */
const GROUP_SIZE = 50;

const summaryQuery = {
  omit: { data: true },
  include: { template: true, _count: { select: { downloads: true } } },
} as const;

type SummaryRow = Prisma.CvGetPayload<typeof summaryQuery>;

function toSummary(row: SummaryRow): CvSummary {
  const { id, key, name, accentColor } = toTemplateDto(row.template);
  return {
    id: row.id,
    title: row.title,
    candidateName: row.candidateName,
    status: row.status,
    revision: row.revision,
    template: { id, key, name, accentColor },
    photoVersion: photoVersion(row.photoKey),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    firstDownloadedAt: row.firstDownloadedAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    downloadCount: row._count.downloads,
  };
}

/** The random part of the storage key: enough to bust caches without exposing where files live. */
export function photoVersion(photoKey: string | null): string | null {
  return photoKey ? (/([^/]+)\.\w+$/.exec(photoKey)?.[1] ?? null) : null;
}

/** Fills in anything added to the CV format since this CV was last saved. */
export function readCvData(stored: Prisma.JsonValue): CvData {
  const blank = emptyCvData();
  const data = stored as Partial<CvData>;
  return { ...blank, ...data, personal: { ...blank.personal, ...data.personal } };
}

@Injectable()
export class CvsService {
  private readonly logger = new Logger(CvsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly templates: CvTemplatesService,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
    private readonly storage: ObjectStorage,
  ) {}

  async create(user: AuthUser, input: CreateCvInput, ip: string | null): Promise<CvDetail> {
    const template = await this.templates.requireActive(input.templateId);
    const id = await this.prisma.$transaction(async (tx) => {
      const cv = await tx.cv.create({
        data: {
          userId: user.id,
          templateId: template.id,
          title: input.title,
          data: emptyCvData(),
        },
        select: { id: true },
      });
      await this.audit.record(
        {
          action: 'cv.created',
          actorId: user.id,
          entity: { type: 'Cv', id: cv.id },
          summary: `Created CV “${input.title}”`,
          ip,
        },
        tx,
      );
      return cv.id;
    });
    return this.get(user, id);
  }

  async list(userId: string, query: ListCvsQuery): Promise<Paginated<CvSummary>> {
    const where: Prisma.CvWhereInput = {
      userId,
      status: query.status,
      archivedAt: query.archived === 'true' ? { not: null } : null,
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { candidateName: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.cv.findMany({
        ...summaryQuery,
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.cv.count({ where }),
    ]);
    return { items: rows.map(toSummary), total, page: query.page, pageSize: query.pageSize };
  }

  /** Admins can open any CV; everyone else only their own. Others' CVs look like they don't exist. */
  async get(viewer: AuthUser, id: string): Promise<CvDetail> {
    const row = await this.prisma.cv.findFirst({
      where: { id, ...this.visibleTo(viewer) },
      include: {
        template: true,
        _count: { select: { downloads: true } },
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    if (!row) throw ApiException.notFound('CV');
    return { ...toSummary(row), owner: row.user, data: readCvData(row.data) };
  }

  async update(user: AuthUser, id: string, input: UpdateCvInput): Promise<CvSummary> {
    const current = await this.prisma.cv.findFirst({
      where: { id, userId: user.id },
      select: { templateId: true },
    });
    if (!current) throw ApiException.notFound('CV');
    // A CV may keep a template that has since been switched off, but not move to one.
    if (input.templateId && input.templateId !== current.templateId) {
      await this.templates.requireActive(input.templateId);
    }
    await this.saveRevision(user.id, id, input.revision, {
      title: input.title,
      templateId: input.templateId,
      ...(input.data && {
        data: input.data,
        candidateName: candidateName(input.data),
      }),
    });
    return this.summary(id);
  }

  /** Applies a change only if nobody has changed the CV since `revision`. */
  async saveRevision(
    userId: string,
    id: string,
    revision: number,
    data: Omit<Prisma.CvUncheckedUpdateManyInput, 'id' | 'userId' | 'revision'>,
  ): Promise<void> {
    const { count } = await this.prisma.cv.updateMany({
      where: { id, userId, revision, archivedAt: null },
      data: { ...data, revision: { increment: 1 }, updatedAt: new Date() },
    });
    if (count === 1) return;

    const cv = await this.prisma.cv.findFirst({
      where: { id, userId },
      select: { archivedAt: true },
    });
    if (!cv) throw ApiException.notFound('CV');
    if (cv.archivedAt) {
      throw ApiException.conflict('Restore this CV before editing it', ERROR_CODES.CV_ARCHIVED);
    }
    throw ApiException.conflict(
      'This CV was changed somewhere else. Reload it to continue.',
      ERROR_CODES.CV_REVISION_CONFLICT,
    );
  }

  async summary(id: string): Promise<CvSummary> {
    return toSummary(await this.prisma.cv.findUniqueOrThrow({ ...summaryQuery, where: { id } }));
  }

  /** Deletes a draft for good. A billed CV is archived instead, so its charge keeps its subject. */
  async remove(user: AuthUser, id: string, ip: string | null): Promise<DeleteCvResult> {
    const { outcome, photoKey } = await this.prisma.$transaction(async (tx) => {
      // Serialises with a download that may be billing this CV right now.
      await this.billing.lockAccount(user.id, tx);
      const cv = await tx.cv.findFirst({
        where: { id, userId: user.id },
        select: { title: true, photoKey: true, archivedAt: true, charge: { select: { id: true } } },
      });
      if (!cv) throw ApiException.notFound('CV');

      if (cv.charge) {
        if (!cv.archivedAt) {
          await tx.cv.update({ where: { id }, data: { archivedAt: new Date() } });
          await this.audit.record(
            {
              action: 'cv.archived',
              actorId: user.id,
              entity: { type: 'Cv', id },
              summary: `Archived CV “${cv.title}”`,
              ip,
            },
            tx,
          );
        }
        return { outcome: 'archived' as const, photoKey: null };
      }
      await tx.cv.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'cv.deleted',
          actorId: user.id,
          entity: { type: 'Cv', id },
          summary: `Deleted draft CV “${cv.title}”`,
          ip,
        },
        tx,
      );
      return { outcome: 'deleted' as const, photoKey: cv.photoKey };
    });
    if (photoKey) await this.discardPhoto(photoKey);
    return { outcome };
  }

  async restore(user: AuthUser, id: string, ip: string | null): Promise<CvSummary> {
    await this.prisma.$transaction(async (tx) => {
      const cv = await tx.cv.findFirst({
        where: { id, userId: user.id },
        select: { title: true, archivedAt: true },
      });
      if (!cv) throw ApiException.notFound('CV');
      if (!cv.archivedAt) return;
      await tx.cv.update({ where: { id }, data: { archivedAt: null } });
      await this.audit.record(
        {
          action: 'cv.restored',
          actorId: user.id,
          entity: { type: 'Cv', id },
          summary: `Restored CV “${cv.title}”`,
          ip,
        },
        tx,
      );
    });
    return this.summary(id);
  }

  async listGroupedByUser(query: AdminListCvsQuery): Promise<Paginated<AdminCvGroup>> {
    const contains = { contains: query.search, mode: 'insensitive' } as const;
    const where: Prisma.CvWhereInput = {
      userId: query.userId,
      status: query.status,
      ...(query.archived !== 'all' && {
        archivedAt: query.archived === 'true' ? { not: null } : null,
      }),
      ...(query.search && {
        OR: [
          { title: contains },
          { candidateName: contains },
          { user: { fullName: contains } },
          { user: { email: contains } },
        ],
      }),
    };
    const [groups, total] = await Promise.all([
      this.prisma.cv.groupBy({
        by: ['userId'],
        where,
        _count: { _all: true },
        _max: { updatedAt: true },
        orderBy: [{ _max: { updatedAt: 'desc' } }, { userId: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where: { cvs: { some: where } } }),
    ]);
    const users = await this.prisma.user.findMany({
      where: { id: { in: groups.map((group) => group.userId) } },
      select: { id: true, fullName: true, email: true, isActive: true },
    });
    const items = await Promise.all(
      groups.map(async (group) => {
        const rows = await this.prisma.cv.findMany({
          ...summaryQuery,
          where: { AND: [where, { userId: group.userId }] },
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: GROUP_SIZE,
        });
        const user = users.find(({ id }) => id === group.userId);
        if (!user) throw new Error(`CVs reference missing user ${group.userId}`);
        return { user, totalCvs: group._count._all, cvs: rows.map(toSummary) };
      }),
    );
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  visibleTo(viewer: AuthUser): Prisma.CvWhereInput {
    return viewer.role === 'ADMIN' ? {} : { userId: viewer.id };
  }

  /** The database no longer points at the file, so a failure here only wastes a little space. */
  async discardPhoto(key: string): Promise<void> {
    try {
      await this.storage.delete(key);
    } catch (error) {
      this.logger.warn(`Could not delete ${key}: ${(error as Error).message}`);
    }
  }
}
