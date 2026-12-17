import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  auditLogSchema,
  type ListAuditLogsQuery,
  listAuditLogsQuerySchema,
} from '@europass/shared';
import { ApiAuthenticated, ApiPage } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { AuditService } from './audit.service.js';

@ApiTags('Activity logs')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('admin/audit-logs')
export class AuditLogsController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Search the activity log, newest first' })
  @ApiPage(auditLogSchema)
  list(@Query({ schema: listAuditLogsQuerySchema }) query: ListAuditLogsQuery) {
    return this.audit.list(query);
  }
}
