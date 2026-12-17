import type {
  AdminUserBilling,
  CreatePaymentInput,
  ListBalancesQuery,
  ListPaymentsQuery,
  ListTransactionsQuery,
  Paginated,
  Payment,
  PaymentDetail,
  Pricing,
  PricingHistoryItem,
  Transaction,
  UpdatePricingInput,
  UserBalanceRow,
  UserBillingSummary,
} from '@europass/shared';
import { http } from '@/lib/api';

export const billingService = {
  async mySummary(): Promise<UserBillingSummary> {
    return (await http.get('/billing/me')).data;
  },
  async myTransactions(params: Partial<ListTransactionsQuery>): Promise<Paginated<Transaction>> {
    return (await http.get('/billing/me/transactions', { params })).data;
  },
  async balances(params: Partial<ListBalancesQuery>): Promise<Paginated<UserBalanceRow>> {
    return (await http.get('/admin/billing', { params })).data;
  },
  async userBilling(userId: string): Promise<AdminUserBilling> {
    return (await http.get(`/admin/billing/users/${userId}`)).data;
  },
  async userTransactions(
    userId: string,
    params: Partial<ListTransactionsQuery>,
  ): Promise<Paginated<Transaction>> {
    return (await http.get(`/admin/billing/users/${userId}/transactions`, { params })).data;
  },
};

export const paymentsService = {
  async list(params: Partial<ListPaymentsQuery>): Promise<Paginated<Payment>> {
    return (await http.get('/admin/payments', { params })).data;
  },
  async get(id: string): Promise<PaymentDetail> {
    return (await http.get(`/admin/payments/${id}`)).data;
  },
  async create(input: CreatePaymentInput): Promise<PaymentDetail> {
    return (await http.post('/admin/payments', input)).data;
  },
};

export const pricingService = {
  async current(): Promise<Pricing> {
    return (await http.get('/pricing')).data;
  },
  async history(): Promise<PricingHistoryItem[]> {
    return (await http.get('/admin/pricing/history')).data;
  },
  async update(input: UpdatePricingInput): Promise<Pricing> {
    return (await http.patch('/admin/pricing', input)).data;
  },
};
