import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CreatePaymentInput,
  createPaymentSchema,
  type ListPaymentsQuery,
  listPaymentsQuerySchema,
  paymentDetailSchema,
  paymentSchema,
  uuidSchema,
} from '@europass/shared';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('Payments (admin)')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('admin/payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Record a payment and allocate it',
    description:
      'Pays the selected charges first, then the oldest unpaid ones. Anything left over stays as ' +
      'unapplied credit and pays future charges automatically.',
  })
  @ApiResult(paymentDetailSchema, { status: 201, errors: [400, 404, 409] })
  create(
    @CurrentUser() actor: AuthUser,
    @Body({ schema: createPaymentSchema }) body: CreatePaymentInput,
    @ClientIp() ip: string | null,
  ) {
    return this.payments.create(actor, body, ip);
  }

  @Get()
  @ApiOperation({ summary: 'Search payments, most recently received first' })
  @ApiPage(paymentSchema)
  list(@Query({ schema: listPaymentsQuerySchema }) query: ListPaymentsQuery) {
    return this.payments.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'A payment and the charges it paid' })
  @ApiResult(paymentDetailSchema, { errors: [404] })
  get(@Param('id', { schema: uuidSchema }) id: string) {
    return this.payments.get(id);
  }
}
