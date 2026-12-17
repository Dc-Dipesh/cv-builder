import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  pricingHistoryItemSchema,
  pricingSchema,
  type UpdatePricingInput,
  updatePricingSchema,
} from '@europass/shared';
import { z } from 'zod';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiResult } from '../common/api-docs.js';
import { ApiException } from '../common/api.exception.js';
import { Roles } from '../roles/roles.decorator.js';
import { PricingService } from './pricing.service.js';

@ApiTags('Pricing')
@ApiAuthenticated()
@Controller()
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Get('pricing')
  @ApiOperation({ summary: 'The current price per CV' })
  @ApiResult(pricingSchema, { errors: [404] })
  async current() {
    const price = await this.pricing.current();
    if (!price) throw ApiException.notFound('Price');
    return price;
  }

  @Roles('ADMIN')
  @Get('admin/pricing/history')
  @ApiOperation({ summary: 'Every price so far, newest first' })
  @ApiResult(z.array(pricingHistoryItemSchema))
  history() {
    return this.pricing.history();
  }

  @Roles('ADMIN')
  @Patch('admin/pricing')
  @ApiOperation({ summary: 'Set a new price per CV. Existing charges are unaffected.' })
  @ApiResult(pricingSchema, { errors: [400] })
  update(
    @CurrentUser() actor: AuthUser,
    @Body({ schema: updatePricingSchema }) body: UpdatePricingInput,
    @ClientIp() ip: string | null,
  ) {
    return this.pricing.update(actor, body, ip);
  }
}
