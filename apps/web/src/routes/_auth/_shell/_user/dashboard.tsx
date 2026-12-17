import { formatMoney } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Stat, StatRow } from '@/components/dashboard/stat';
import { EmptyState, LoadError } from '@/components/layout/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSessionUser } from '@/features/auth/session';
import { mySummaryQuery } from '@/features/billing/queries';
import { CvStatusTag } from '@/features/cvs/cv-tags';
import { NewCvDialog } from '@/features/cvs/new-cv-dialog';
import { myCvsQuery } from '@/features/cvs/queries';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/_user/dashboard')({ component: DashboardPage });

function DashboardPage() {
  const { fullName } = useSessionUser();
  const summary = useQuery(mySummaryQuery());
  const recent = useQuery(myCvsQuery({ page: 1, pageSize: 5 }));
  const [isCreating, setIsCreating] = useState(false);
  const { data } = summary;
  const newCvButton = (
    <Button onClick={() => setIsCreating(true)}>
      <Plus aria-hidden /> New CV
    </Button>
  );

  return (
    <>
      <PageHeader title={`Hello, ${fullName}`} actions={newCvButton} />
      <div className="space-y-6">
        {summary.error && !data ? (
          <LoadError message={summary.error.message} onRetry={() => void summary.refetch()} />
        ) : (
          <StatRow>
            <Stat
              label="You owe"
              value={data && formatMoney(data.outstandingMinor)}
              owed={(data?.outstandingMinor ?? 0) > 0}
              note={
                data &&
                (data.unappliedCreditMinor > 0 ? (
                  `${formatMoney(data.unappliedCreditMinor)} credit`
                ) : (
                  <TextLink to="/billing">See the details</TextLink>
                ))
              }
            />
            <Stat
              label="Your CVs"
              value={data && String(data.totalCvs)}
              note={data && `${data.downloadedCvs} downloaded`}
            />
            <Stat
              label="Price per CV"
              value={
                data &&
                (data.currentPriceMinor === null ? 'Not set' : formatMoney(data.currentPriceMinor))
              }
              note="Charged once, at the first download"
            />
          </StatRow>
        )}
        <Panel
          heading="Continue where you left off"
          actions={
            <TextLink to="/cvs" className="text-sm">
              All CVs
            </TextLink>
          }
          flush
        >
          {recent.error && !recent.data ? (
            <LoadError message={recent.error.message} onRetry={() => void recent.refetch()} />
          ) : recent.data?.total === 0 ? (
            <div className="px-5 pb-6">
              <EmptyState title="You have no CVs yet" action={newCvButton}>
                Writing one is free. You are charged once, when you first download it.
              </EmptyState>
            </div>
          ) : (
            <ul className="divide-y border-t">
              {!recent.data &&
                Array.from({ length: 3 }, (_, index) => (
                  <li key={index} className="px-5 py-5">
                    <Skeleton className="h-4 w-56" />
                  </li>
                ))}
              {recent.data?.items.map((cv) => (
                <li
                  key={cv.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <TextLink to="/cvs/$cvId" params={{ cvId: cv.id }}>
                      {cv.title}
                    </TextLink>
                    <CvStatusTag cv={cv} />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Edited {formatDateTime(cv.updatedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <NewCvDialog open={isCreating} onOpenChange={setIsCreating} />
    </>
  );
}
