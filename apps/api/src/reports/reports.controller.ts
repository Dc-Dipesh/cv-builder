import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  type ExportQuery,
  exportQuerySchema,
  financialReportSchema,
  overviewReportSchema,
  type ReportRange,
  reportRangeSchema,
  userReportRowSchema,
  type UsersReportQuery,
  usersReportQuerySchema,
} from '@europass/shared';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Reports (admin)')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('admin/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform totals and the last 12 months' })
  @ApiResult(overviewReportSchema)
  overview() {
    return this.reports.overview();
  }

  @Get('financial')
  @ApiOperation({ summary: 'Charges and collections in a date range' })
  @ApiResult(financialReportSchema, { errors: [400] })
  financial(@Query({ schema: reportRangeSchema }) range: ReportRange) {
    return this.reports.financial(range);
  }

  @Get('users')
  @ApiOperation({ summary: 'CV and money totals by user' })
  @ApiPage(userReportRowSchema)
  users(@Query({ schema: usersReportQuerySchema }) query: UsersReportQuery) {
    return this.reports.users(query);
  }

  @Get('export')
  @ApiOperation({ summary: 'Download a report as CSV' })
  @ApiProduces('text/csv')
  @ApiResponse({ status: 200, description: 'CSV file, UTF-8' })
  async export(
    @CurrentUser() actor: AuthUser,
    @Query({ schema: exportQuerySchema }) query: ExportQuery,
    @ClientIp() ip: string | null,
  ) {
    const { filename, content } = await this.reports.export(actor, query, ip);
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
