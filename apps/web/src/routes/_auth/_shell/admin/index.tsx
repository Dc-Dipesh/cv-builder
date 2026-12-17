import { formatMoney } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Owed } from '@/components/billing/money';
import { MonthlyChart } from '@/components/dashboard/monthly-chart';
import { Stat, StatRow } from '@/components/dashboard/stat';
import { LoadError } from '@/components/layout/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Skeleton } from '@/components/ui/skeleton';
import { actionLabel } from '@/features/reports/activity-columns';
import { auditLogsQuery, overviewQuery } from '@/features/reports/queries';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/')({ component: OverviewPage });

function OverviewPage() {
  const { data, error, refetch } = useQuery(overviewQuery());
  const activity = useQuery(auditLogsQuery({ page: 1, pageSize: 6 }));

  if (error && !data) {
    return (
      <>
        <PageHeader title="Overview" />
        <LoadError message={error.message} onRetry={() => void refetch()} />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Overview" />
      <div className="space-y-6">
        <StatRow>
          <Stat
            label="Owed to you"
            value={data && formatMoney(data.outstandingMinor)}
            owed={(data?.outstandingMinor ?? 0) > 0}
            note={
              data && data.unappliedCreditMinor > 0
                ? `${formatMoney(data.unappliedCreditMinor)} held as credit`
                : undefined
            }
          />
          <Stat
            label="Collected this month"
            value={data && formatMoney(data.collectedThisMonthMinor)}
          />
          <Stat
            label="Collected in total"
            value={data && formatMoney(data.totalPaidMinor)}
            note={data && `${formatMoney(data.totalChargedMinor)} charged`}
          />
          <Stat
            label="CVs"
            value={data && String(data.totalCvs)}
            note={data && `${data.downloadedCvs} downloaded`}
          />
          <Stat
            label="Users"
            value={data && String(data.totalUsers)}
            note={data && `${data.activeUsers} active`}
          />
        </StatRow>

        <MonthlyChart
          months={data?.monthly}
          currency={data?.currency}
          description={`The last 12 months, in ${data?.currency ?? 'NPR'}`}
        />

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel
            heading="Largest balances"
            actions={
              <TextLink to="/admin/billing" search={{ filter: 'outstanding' }} className="text-sm">
                All balances
              </TextLink>
            }
            flush
          >
            <ul className="divide-y border-t">
              {!data && <LoadingRows />}
              {data?.topBalances.map(({ userId, fullName, outstandingMinor }) => (
                <li key={userId} className="flex items-center justify-between gap-4 px-5 py-3">
                  <TextLink to="/admin/users/$userId" params={{ userId }} className="truncate">
                    {fullName}
                  </TextLink>
                  <Owed amountMinor={outstandingMinor} className="whitespace-nowrap" />
                </li>
              ))}
              {data?.topBalances.length === 0 && (
                <li className="px-5 py-4 text-muted-foreground">Nobody owes anything.</li>
              )}
            </ul>
          </Panel>

          <Panel
            heading="Latest activity"
            actions={
              <TextLink to="/admin/activity" className="text-sm">
                Full log
              </TextLink>
            }
            flush
          >
            <ul className="divide-y border-t">
              {activity.isPending && <LoadingRows />}
              {activity.error && !activity.data && (
                <li className="px-5 py-4 text-muted-foreground">{activity.error.message}</li>
              )}
              {activity.data?.items.map(({ id, action, summary, actor, createdAt }) => (
                <li key={id} className="px-5 py-3">
                  <p className="flex items-baseline justify-between gap-4">
                    <span className="font-medium">{actionLabel(action)}</span>
                    <span className="text-sm whitespace-nowrap text-muted-foreground">
                      {formatDateTime(createdAt)}
                    </span>
                  </p>
                  <p className="truncate text-sm text-muted-foreground" title={summary}>
                    {[actor?.fullName, summary !== actionLabel(action) && summary]
                      .filter(Boolean)
                      .join(': ')}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function LoadingRows() {
  return Array.from({ length: 5 }, (_, index) => (
    <li key={index} className="px-5 py-4">
      <Skeleton className="h-4 w-2/3" />
    </li>
  ));
}
