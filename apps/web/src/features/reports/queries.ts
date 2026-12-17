import type { ListAuditLogsQuery, ReportRange, UsersReportQuery } from '@europass/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { reportsService } from '@/services/reports.service';

export const overviewQuery = () =>
  queryOptions({ queryKey: ['reports', 'overview'], queryFn: reportsService.overview });

export const financialReportQuery = (range: ReportRange) =>
  queryOptions({
    queryKey: ['reports', 'financial', range],
    queryFn: () => reportsService.financial(range),
    placeholderData: keepPreviousData,
  });

export const usersReportQuery = (params: Partial<UsersReportQuery>) =>
  queryOptions({
    queryKey: ['reports', 'users', params],
    queryFn: () => reportsService.users(params),
    placeholderData: keepPreviousData,
  });

export const auditLogsQuery = (params: Partial<ListAuditLogsQuery>) =>
  queryOptions({
    queryKey: ['audit-logs', params],
    queryFn: () => reportsService.auditLogs(params),
    placeholderData: keepPreviousData,
  });
