import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cvDownloadSchema,
  type DownloadCvInput,
  downloadCvSchema,
  downloadResultSchema,
  type PaginationQuery,
  paginationQuerySchema,
  uuidSchema,
} from '@europass/shared';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { DownloadsService } from './downloads.service.js';

@ApiTags('Downloads')
@ApiAuthenticated()
@Controller('cvs/:id')
export class DownloadsController {
  constructor(private readonly downloads: DownloadsService) {}

  @Roles('USER')
  @Post('download')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Authorise a download and charge for the first one',
    description:
      'Call after the PDF has been generated and before giving it to the user. The first call for ' +
      'a CV creates its only charge; every later call is free, including after edits.',
  })
  @ApiResult(downloadResultSchema, { errors: [400, 404, 409, 422] })
  download(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: downloadCvSchema }) body: DownloadCvInput,
    @ClientIp() ip: string | null,
  ) {
    return this.downloads.download(user, id, body, ip);
  }

  @Roles('USER', 'ADMIN')
  @Get('downloads')
  @ApiOperation({ summary: 'Every download of a CV, newest first' })
  @ApiPage(cvDownloadSchema)
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Query({ schema: paginationQuerySchema }) query: PaginationQuery,
  ) {
    return this.downloads.history(user, id, query);
  }
}
