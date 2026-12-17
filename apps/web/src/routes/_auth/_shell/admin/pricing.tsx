import { formatMoney } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { LoadError } from '@/components/layout/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PriceForm } from '@/features/billing/price-form';
import { pricingHistoryQuery } from '@/features/billing/queries';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/pricing')({ component: PricingPage });

function PricingPage() {
  const history = useQuery(pricingHistoryQuery());
  const current = history.data?.[0] ?? null;

  if (history.error && !history.data) {
    return (
      <>
        <PageHeader title="Pricing" />
        <LoadError message={history.error.message} onRetry={() => void history.refetch()} />
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Pricing"
        description="Each CV is charged once, at its first download, at the price on that day."
      />
      <div className="space-y-6">
        <Panel heading="Price per CV">
          <p className="mb-5 text-3xl font-semibold tracking-tight">
            {history.data ? (
              current ? (
                formatMoney(current.amountMinor)
              ) : (
                'Not set'
              )
            ) : (
              <Skeleton className="h-9 w-40" />
            )}
          </p>
          <PriceForm current={current} />
        </Panel>
        <Panel heading="Price history" flush>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">From</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">CVs charged</TableHead>
                <TableHead className="hidden sm:table-cell">Set by</TableHead>
                <TableHead className="hidden pr-5 md:table-cell">Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.data?.map((price) => (
                <TableRow key={price.id}>
                  <TableCell className="py-3 pl-5">{formatDateTime(price.effectiveFrom)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(price.amountMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{price.chargeCount}</TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {price.changedBy ?? 'Initial setup'}
                  </TableCell>
                  <TableCell className="hidden pr-5 whitespace-normal md:table-cell">
                    {price.note}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      </div>
    </>
  );
}
