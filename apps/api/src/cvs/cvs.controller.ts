import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  adminCvGroupSchema,
  type AdminListCvsQuery,
  adminListCvsQuerySchema,
  type CreateCvInput,
  createCvSchema,
  cvDetailSchema,
  cvSummarySchema,
  deleteCvResultSchema,
  type ListCvsQuery,
  listCvsQuerySchema,
  type UpdateCvInput,
  updateCvSchema,
  uuidSchema,
} from '@europass/shared';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { CvPhotosService } from './cv-photos.service.js';
import { CvsService } from './cvs.service.js';

/** Vercel refuses requests above 4.5 MB before they get here, with an answer nobody understands. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

@ApiTags('CVs')
@ApiAuthenticated()
@Roles('USER')
@Controller('cvs')
export class CvsController {
  constructor(
    private readonly cvs: CvsService,
    private readonly photos: CvPhotosService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Start a new CV. Free.' })
  @ApiResult(cvDetailSchema, { status: 201, errors: [400, 409] })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createCvSchema }) body: CreateCvInput,
    @ClientIp() ip: string | null,
  ) {
    return this.cvs.create(user, body, ip);
  }

  @Get()
  @ApiOperation({ summary: 'Your CVs, most recently edited first' })
  @ApiPage(cvSummarySchema)
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listCvsQuerySchema }) query: ListCvsQuery,
  ) {
    return this.cvs.list(user.id, query);
  }

  @Roles('USER', 'ADMIN')
  @Get(':id')
  @ApiOperation({ summary: 'One CV with its content. Admins can open anyone’s.' })
  @ApiResult(cvDetailSchema, { errors: [404] })
  get(@CurrentUser() user: AuthUser, @Param('id', { schema: uuidSchema }) id: string) {
    return this.cvs.get(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Save changes. Used by autosave, so incomplete entries are accepted.' })
  @ApiResult(cvSummarySchema, { errors: [400, 404, 409] })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateCvSchema }) body: UpdateCvInput,
  ) {
    return this.cvs.update(user, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a draft, or archive a CV that has been billed' })
  @ApiResult(deleteCvResultSchema, { errors: [404] })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @ClientIp() ip: string | null,
  ) {
    return this.cvs.remove(user, id, ip);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Bring an archived CV back' })
  @ApiResult(cvSummarySchema, { errors: [404] })
  restore(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @ClientIp() ip: string | null,
  ) {
    return this.cvs.restore(user, id, ip);
  }

  @Post(':id/photo')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } }))
  @ApiOperation({ summary: 'Upload or replace the profile photo (JPEG, PNG or WebP, up to 5 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiResult(cvSummarySchema, { errors: [400, 404, 409, 413] })
  uploadPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.photos.replace(user, id, file?.buffer);
  }

  @Roles('USER', 'ADMIN')
  @Get(':id/photo')
  @ApiOperation({ summary: 'The profile photo' })
  @ApiProduces('image/jpeg')
  @ApiResponse({ status: 200, description: 'JPEG image' })
  async photo(@CurrentUser() user: AuthUser, @Param('id', { schema: uuidSchema }) id: string) {
    return new StreamableFile(await this.photos.read(user, id), { type: 'image/jpeg' });
  }

  @Delete(':id/photo')
  @ApiOperation({ summary: 'Remove the profile photo' })
  @ApiResult(cvSummarySchema, { errors: [404, 409] })
  removePhoto(@CurrentUser() user: AuthUser, @Param('id', { schema: uuidSchema }) id: string) {
    return this.photos.remove(user, id);
  }
}

@ApiTags('CVs (admin)')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('admin')
export class AdminCvsController {
  constructor(private readonly cvs: CvsService) {}

  @Get('cvs')
  @ApiOperation({ summary: 'All CVs grouped by user. Pages count users, not CVs.' })
  @ApiPage(adminCvGroupSchema)
  grouped(@Query({ schema: adminListCvsQuerySchema }) query: AdminListCvsQuery) {
    return this.cvs.listGroupedByUser(query);
  }

  @Get('users/:id/cvs')
  @ApiOperation({ summary: 'One user’s CVs' })
  @ApiPage(cvSummarySchema)
  byUser(
    @Param('id', { schema: uuidSchema }) id: string,
    @Query({ schema: listCvsQuerySchema }) query: ListCvsQuery,
  ) {
    return this.cvs.list(id, query);
  }
}
