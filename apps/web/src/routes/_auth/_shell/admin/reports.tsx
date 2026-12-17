import {
  formatMoney,
  PAYMENT_METHOD_LABELS,
  type ReportRange,
  type UserReportRow,
} from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Owed } from '@/components/billing/money';
import { MonthlyChart } from '@/components/dashboard/monthly-chart';
import { Stat, StatRow } from '@/components/dashboard/stat';
import { type Column, DataTable, EmptyState, LoadError } from '@/components/layout/data-table';
import { DateRangeFilter, FilterBar, SearchFilter, SelectFilter } from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ExportMenu } from '@/features/reports/export-menu';
import { financialReportQuery, usersReportQuery } from '@/features/reports/queries';
import { reportsSearch } from '@/schemas/search';
import { formatDateTime, monthsAgo, today } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/reports')({
  validateSearch: reportsSearch,
  component: ReportsPage,
});

const PERIODS = [
  { label: 'This month', months: 0 },
  { label: '3 months', months: 2 },
  { label: '12 months', months: 11 },
];

const userColumns: Column<UserReportRow>[] = [
  {
    header: 'User',
    cell: ({ userId, fullName, email }) => (
      <>
        <TextLink to="/admin/users/$userId" params={{ userId }}>
          {fullName}
        </TextLink>
        <p className="text-sm break-all text-muted-foreground">{email}</p>
      </>
    ),
  },
  { header: 'CVs', numeric: true, className: 'hidden sm:table-cell', cell: (row) => row.cvCount },
  {
    header: 'Downloaded',
    numeric: true,
    className: 'hidden sm:table-cell',
    cell: (row) => row.downloadedCvCount,
  },
  {
    header: 'Charged',
    numeric: true,
    className: 'whitespace-nowrap',
    cell: (row) => formatMoney(row.chargedMinor),
  },
  {
    header: 'Paid',
    numeric: true,
    className: 'hidden whitespace-nowrap md:table-cell',
    cell: (row) => formatMoney(row.paidMinor),
  },
  {
    header: 'Owes',
    numeric: true,
    className: 'hidden whitespace-nowrap md:table-cell',
    cell: (row) => <Owed amountMinor={row.outstandingMinor} />,
  },
  {
    header: 'Last sign-in',
    className: 'hidden whitespace-nowrap lg:table-cell',
    cell: ({ lastLoginAt }) => (lastLoginAt ? formatDateTime(lastLoginAt) : 'Never'),
  },
];

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const range: ReportRange = { from: search.from ?? monthsAgo(11), to: search.to ?? today() };
  const isValid = range.from <= range.to;
  const report = useQuery({ ...financialReportQuery(range), enabled: isValid });
  const users = useQuery(
    usersReportQuery({ page: search.page, search: search.search, sort: search.sort }),
  );
  const { data } = report;
  const change = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, ...next }), replace: true, resetScroll: false });

  return (
    <>
      <PageHeader title="Reports" actions={<ExportMenu range={range} />} />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <DateRangeFilter from={range.from} to={range.to} onChange={change} />
          <div className="flex gap-1.5">
            {PERIODS.map(({ label, months }) => (
              <Button
                key={label}
                variant="outline"
                size="sm"
                onClick={() => change({ from: monthsAgo(months), to: today() })}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        {!isValid ? (
          <p role="alert" className="text-destructive">
            The end date is before the start date.
          </p>
        ) : report.error && !data ? (
          <LoadError message={report.error.message} onRetry={() => void report.refetch()} />
        ) : (
          <>
            <StatRow>
              <Stat
                label="Collected"
                value={data && formatMoney(data.collectedMinor)}
                note={data && `${data.paymentCount} ${data.paymentCount === 1 ? 'payment' : 'payments'}`}
              />
              <Stat
                label="Charged"
                value={data && formatMoney(data.chargedMinor)}
                note={data && `${data.chargeCount} ${data.chargeCount === 1 ? 'CV' : 'CVs'}`}
              />
            </StatRow>
            <MonthlyChart months={data?.monthly} currency={data?.currency} />
            <Panel heading="Collected by method" flush>
              {data && data.byMethod.length === 0 ? (
                <p className="px-5 pb-5 text-muted-foreground">No payments in this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-5">Method</TableHead>
                      <TableHead className="text-right">Payments</TableHead>
                      <TableHead className="pr-5 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.byMethod.map(({ method, count, amountMinor }) => (
                      <TableRow key={method} className="tabular-nums">
                        <TableCell className="pl-5">{PAYMENT_METHOD_LABELS[method]}</TableCell>
                        <TableCell className="text-right">{count}</TableCell>
                        <TableCell className="pr-5 text-right">{formatMoney(amountMinor)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
          </>
        )}

        <Panel heading="Users" description="Totals since each account was created" flush>
          <FilterBar>
            <SearchFilter
              label="Name or email"
              value={search.search}
              onChange={(value) => change({ search: value, page: undefined })}
            />
            <SelectFilter
              label="Sort by"
              value={search.sort ?? 'charged'}
              options={[
                { value: 'charged', label: 'Charged most' },
                { value: 'outstanding', label: 'Owes most' },
                { value: 'downloads', label: 'Most downloads' },
                { value: 'name', label: 'Name' },
              ]}
              onChange={(sort) => change({ sort, page: undefined })}
            />
          </FilterBar>
          <DataTable
            label="Users"
            query={users}
            columns={userColumns}
            rowKey={({ userId }) => userId}
            onPageChange={(page) => change({ page })}
            empty={<EmptyState title="No user matches" />}
          />
        </Panel>
      </div>
    </>
  );
}
