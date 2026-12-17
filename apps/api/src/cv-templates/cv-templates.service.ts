import { Injectable } from '@nestjs/common';
import {
  type CvTemplate as CvTemplateDto,
  ERROR_CODES,
  type TemplateKey,
  type UpdateCvTemplateInput,
} from '@europass/shared';
import { AuditService } from '../audit-logs/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { ApiException } from '../common/api.exception.js';
import { PrismaService } from '../database/prisma.service.js';
import type { CvTemplate } from '../generated/prisma/client.js';

export const toTemplateDto = (row: CvTemplate): CvTemplateDto => ({
  id: row.id,
  key: row.key as TemplateKey,
  name: row.name,
  description: row.description,
  accentColor: row.accentColor,
  isActive: row.isActive,
  isDefault: row.isDefault,
});

@Injectable()
export class CvTemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Administrators also see templates that are switched off. */
  async list(viewer: AuthUser): Promise<CvTemplateDto[]> {
    const rows = await this.prisma.cvTemplate.findMany({
      where: viewer.role === 'ADMIN' ? {} : { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map(toTemplateDto);
  }

  /** Resolves the template for a CV: the one asked for, or the default. */
  async requireActive(id: string | undefined): Promise<CvTemplate> {
    const template = await this.prisma.cvTemplate.findFirst({
      where: id ? { id, isActive: true } : { isDefault: true, isActive: true },
    });
    if (template) return template;
    throw ApiException.conflict(
      'That template is not available. Choose another one.',
      ERROR_CODES.TEMPLATE_UNAVAILABLE,
    );
  }

  async update(
    actor: AuthUser,
    id: string,
    input: UpdateCvTemplateInput,
    ip: string | null,
  ): Promise<CvTemplateDto> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.cvTemplate.findUnique({ where: { id } });
      if (!current) throw ApiException.notFound('Template');

      const willBeActive = input.isActive ?? current.isActive;
      const willBeDefault = input.isDefault ?? current.isDefault;
      if (willBeDefault && !willBeActive) {
        throw ApiException.conflict(
          'The default template must stay available. Make another template the default first.',
        );
      }
      if (input.isDefault && !current.isDefault) {
        await tx.cvTemplate.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      }
      const updated = await tx.cvTemplate.update({ where: { id }, data: input });
      await this.audit.record(
        {
          action: 'template.updated',
          actorId: actor.id,
          entity: { type: 'CvTemplate', id },
          summary: `Edited template “${updated.name}” (${Object.keys(input).join(', ')})`,
          metadata: { ...input },
          ip,
        },
        tx,
      );
      return toTemplateDto(updated);
    });
  }
}
