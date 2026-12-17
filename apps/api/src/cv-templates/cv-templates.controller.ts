import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  cvTemplateSchema,
  type UpdateCvTemplateInput,
  updateCvTemplateSchema,
  uuidSchema,
} from '@europass/shared';
import { z } from 'zod';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { CvTemplatesService } from './cv-templates.service.js';

@ApiTags('CV templates')
@ApiAuthenticated()
@Controller()
export class CvTemplatesController {
  constructor(private readonly templates: CvTemplatesService) {}

  @Get('cv-templates')
  @ApiOperation({ summary: 'Templates you can choose from' })
  @ApiResult(z.array(cvTemplateSchema))
  list(@CurrentUser() user: AuthUser) {
    return this.templates.list(user);
  }

  @Roles('ADMIN')
  @Patch('admin/cv-templates/:id')
  @ApiOperation({ summary: 'Rename, recolour, enable, disable or make default' })
  @ApiResult(cvTemplateSchema, { errors: [400, 404, 409] })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateCvTemplateSchema }) body: UpdateCvTemplateInput,
    @ClientIp() ip: string | null,
  ) {
    return this.templates.update(actor, id, body, ip);
  }
}
