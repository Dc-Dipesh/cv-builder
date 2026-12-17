import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  adminUserBillingSchema,
  type ListBalancesQuery,
  listBalancesQuerySchema,
  type ListTransactionsQuery,
  listTransactionsQuerySchema,
  transactionSchema,
  userBalanceRowSchema,
  userBillingSummarySchema,
  uuidSchema,
} from '@europass/shared';
import { type AuthUser, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { BillingService } from './billing.service.js';

/** Users only ever see their own money: the ID comes from the session, never from the request. */
@ApiTags('Billing')
@ApiAuthenticated()
@Controller('billing/me')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'Your balance and totals' })
  @ApiResult(userBillingSummarySchema)
  summary(@CurrentUser() user: AuthUser) {
    return this.billing.summary(user.id);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Your charges and payments, newest first' })
  @ApiPage(transactionSchema)
  transactions(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listTransactionsQuerySchema }) query: ListTransactionsQuery,
  ) {
    return this.billing.transactions(user.id, query);
  }
}

@ApiTags('Billing (admin)')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('admin/billing')
export class AdminBillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  @ApiOperation({ summary: 'Balances by user, largest debt first' })
  @ApiPage(userBalanceRowSchema)
  balances(@Query({ schema: listBalancesQuerySchema }) query: ListBalancesQuery) {
    return this.billing.balances(query);
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'One user’s balance and unpaid charges' })
  @ApiResult(adminUserBillingSchema, { errors: [404] })
  user(@Param('id', { schema: uuidSchema }) id: string) {
    return this.billing.adminUserBilling(id);
  }

  @Get('users/:id/transactions')
  @ApiOperation({ summary: 'One user’s charges and payments, newest first' })
  @ApiPage(transactionSchema)
  userTransactions(
    @Param('id', { schema: uuidSchema }) id: string,
    @Query({ schema: listTransactionsQuerySchema }) query: ListTransactionsQuery,
  ) {
    return this.billing.transactions(id, query);
  }
}
