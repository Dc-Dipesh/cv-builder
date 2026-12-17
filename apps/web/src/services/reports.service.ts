import type {
  AuditLog,
  ExportQuery,
  FinancialReport,
  ListAuditLogsQuery,
  OverviewReport,
  Paginated,
  ReportRange,
  UserReportRow,
  UsersReportQuery,
} from '@europass/shared';
import { http } from '@/lib/api';

export const reportsService = {
  async overview(): Promise<OverviewReport> {
    return (await http.get('/admin/reports/overview')).data;
  },
  async financial(params: ReportRange): Promise<FinancialReport> {
    return (await http.get('/admin/reports/financial', { params })).data;
  },
  async users(params: Partial<UsersReportQuery>): Promise<Paginated<UserReportRow>> {
    return (await http.get('/admin/reports/users', { params })).data;
  },
  async exportCsv(params: ExportQuery): Promise<Blob> {
    return (await http.get('/admin/reports/export', { params, responseType: 'blob' })).data;
  },
  async auditLogs(params: Partial<ListAuditLogsQuery>): Promise<Paginated<AuditLog>> {
    return (await http.get('/admin/audit-logs', { params })).data;
  },
};
