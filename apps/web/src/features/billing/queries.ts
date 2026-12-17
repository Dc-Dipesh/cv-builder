import type { ListBalancesQuery, ListPaymentsQuery, ListTransactionsQuery } from '@europass/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { billingService, paymentsService, pricingService } from '@/services/billing.service';

export const mySummaryQuery = () =>
  queryOptions({ queryKey: ['billing', 'me'], queryFn: billingService.mySummary });

export const myTransactionsQuery = (params: Partial<ListTransactionsQuery>) =>
  queryOptions({
    queryKey: ['billing', 'me', 'transactions', params],
    queryFn: () => billingService.myTransactions(params),
    placeholderData: keepPreviousData,
  });

export const balancesQuery = (params: Partial<ListBalancesQuery>) =>
  queryOptions({
    queryKey: ['billing', 'balances', params],
    queryFn: () => billingService.balances(params),
    placeholderData: keepPreviousData,
  });

export const userBillingQuery = (userId: string) =>
  queryOptions({
    queryKey: ['billing', 'user', userId],
    queryFn: () => billingService.userBilling(userId),
  });

export const userTransactionsQuery = (userId: string, params: Partial<ListTransactionsQuery>) =>
  queryOptions({
    queryKey: ['billing', 'user', userId, 'transactions', params],
    queryFn: () => billingService.userTransactions(userId, params),
    placeholderData: keepPreviousData,
  });

export const paymentsQuery = (params: Partial<ListPaymentsQuery>) =>
  queryOptions({
    queryKey: ['payments', 'list', params],
    queryFn: () => paymentsService.list(params),
    placeholderData: keepPreviousData,
  });

export const paymentQuery = (id: string) =>
  queryOptions({ queryKey: ['payments', 'detail', id], queryFn: () => paymentsService.get(id) });

export const pricingQuery = () =>
  queryOptions({ queryKey: ['pricing'], queryFn: pricingService.current });

export const pricingHistoryQuery = () =>
  queryOptions({ queryKey: ['pricing', 'history'], queryFn: pricingService.history });
