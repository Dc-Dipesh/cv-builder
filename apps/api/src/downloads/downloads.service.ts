import { HttpStatus, Injectable } from '@nestjs/common';
import {
  candidateName,
  type CvDownload,
  cvDataCompleteSchema,
  type DownloadCvInput,
  type DownloadResult,
  ERROR_CODES,
  type Paginated,
  type PaginationQuery,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { BillingService } from '../billing/billing.service.js';
import { ApiException } from '../common/api.exception.js';
import { formatPath } from '../common/validation.js';
import { CvsService, readCvData } from '../cvs/cvs.service.js';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class DownloadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly cvs: CvsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Authorises a download of a PDF the browser has already generated.
   *
   * The order matters: the browser renders first, then calls this, and only hands the file to the
   * person once this commits. A failed render never gets here, so it is never charged; a failed
   * commit rolls back, so there is no charge without a download or download without a charge.
   */
  async download(
    user: AuthUser,
    cvId: string,
    input: DownloadCvInput,
    ip: string | null,
  ): Promise<DownloadResult> {
    return this.prisma.$transaction(async (tx) => {
      await this.billing.lockAccount(user.id, tx);

      const cv = await tx.cv.findFirst({
        where: { id: cvId, userId: user.id },
        include: { charge: true },
      });
      if (!cv) throw ApiException.notFound('CV');
      if (cv.archivedAt) {
        throw ApiException.conflict(
          'Restore this CV before downloading it',
          ERROR_CODES.CV_ARCHIVED,
        );
      }
      if (cv.revision !== input.revision) {
        throw ApiException.conflict(
          'This CV changed while the PDF was being prepared. Try again.',
          ERROR_CODES.CV_REVISION_CONFLICT,
        );
      }
      const data = readCvData(cv.data);
      const complete = cvDataCompleteSchema.safeParse(data);
      if (!complete.success) {
        throw new ApiException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          ERROR_CODES.CV_INCOMPLETE,
          'Fix the highlighted details before downloading',
          complete.error.issues
            .slice(0, 50)
            .map(({ path, message }) => ({ path: formatPath(path), message })),
        );
      }

      const download = await tx.cvDownload.create({
        data: {
          cvId,
          userId: user.id,
          templateId: cv.templateId,
          cvRevision: cv.revision,
          candidateName: candidateName(data),
          fileSizeBytes: input.fileSizeBytes,
          ip,
        },
      });
      const charge = cv.charge
        ? null
        : await this.billing.chargeFirstDownload(cv, download.id, ip, tx);
      const firstDownloadedAt = cv.firstDownloadedAt ?? download.createdAt;
      if (!cv.firstDownloadedAt) {
        await tx.cv.update({
          where: { id: cvId },
          data: { status: 'DOWNLOADED', firstDownloadedAt },
        });
      }
      await this.audit.record(
        {
          action: 'cv.downloaded',
          actorId: user.id,
          entity: { type: 'Cv', id: cvId },
          summary: `Downloaded “${cv.title}” (${charge ? 'first download' : 'already billed, free'})`,
          metadata: { downloadId: download.id, revision: cv.revision },
          ip,
        },
        tx,
      );
      const balance = await this.billing.balance(user.id, tx);
      return {
        downloadId: download.id,
        charged: charge !== null,
        chargeAmountMinor: charge?.amountMinor ?? null,
        currency: balance.currency,
        outstandingMinor: balance.outstandingMinor,
        firstDownloadedAt: firstDownloadedAt.toISOString(),
      };
    });
  }

  async history(
    viewer: AuthUser,
    cvId: string,
    query: PaginationQuery,
  ): Promise<Paginated<CvDownload>> {
    const cv = await this.prisma.cv.findFirst({
      where: { id: cvId, ...this.cvs.visibleTo(viewer) },
      select: { id: true },
    });
    if (!cv) throw ApiException.notFound('CV');
    const [rows, total] = await Promise.all([
      this.prisma.cvDownload.findMany({
        where: { cvId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { template: { select: { name: true } }, charge: { select: { id: true } } },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.cvDownload.count({ where: { cvId } }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        cvRevision: row.cvRevision,
        candidateName: row.candidateName,
        templateName: row.template.name,
        charged: row.charge !== null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
