import { formatMoney, type UserBalanceRow } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Owed } from '@/components/billing/money';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import { FilterBar, SearchFilter, SelectFilter } from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { balancesQuery } from '@/features/billing/queries';
import { RecordPaymentDialog } from '@/features/payments/record-payment-dialog';
import { UserTags } from '@/features/users/user-tags';
import { balancesSearch } from '@/schemas/search';
import { formatCalendarDate } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/billing')({
  validateSearch: balancesSearch,
  component: BalancesPage,
});

function BalancesPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const balances = useQuery(balancesQuery(search));
  const [payingId, setPayingId] = useState<string | null>(null);
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, page: undefined, ...next }), replace: true });

  const columns: Column<UserBalanceRow>[] = [
    {
      header: 'User',
      cell: ({ userId, fullName, email, isActive }) => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <TextLink to="/admin/users/$userId" params={{ userId }}>
              {fullName}
            </TextLink>
            <UserTags isActive={isActive} />
          </div>
          <p className="text-sm break-all text-muted-foreground">{email}</p>
        </>
      ),
    },
    {
      header: 'CVs charged',
      numeric: true,
      className: 'hidden lg:table-cell',
      cell: ({ chargeCount }) => chargeCount,
    },
    {
      header: 'Charged',
      numeric: true,
      className: 'hidden whitespace-nowrap md:table-cell',
      cell: ({ totalChargedMinor }) => formatMoney(totalChargedMinor),
    },
    {
      header: 'Paid',
      numeric: true,
      className: 'hidden whitespace-nowrap md:table-cell',
      cell: ({ totalPaidMinor }) => formatMoney(totalPaidMinor),
    },
    {
      header: 'Last payment',
      className: 'hidden whitespace-nowrap lg:table-cell',
      cell: ({ lastPaymentOn }) =>
        lastPaymentOn ? (
          formatCalendarDate(lastPaymentOn)
        ) : (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      header: 'Owes',
      numeric: true,
      className: 'whitespace-nowrap',
      cell: ({ outstandingMinor, unappliedCreditMinor }) =>
        unappliedCreditMinor > 0 ? (
          <span className="text-good">{formatMoney(unappliedCreditMinor)} credit</span>
        ) : (
          <Owed amountMinor={outstandingMinor} />
        ),
    },
    {
      // On phones the user's own page has this button.
      header: 'Record payment',
      className: 'hidden w-px sm:table-cell',
      cell: ({ userId, fullName }) => (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Record a payment from ${fullName}`}
          onClick={() => setPayingId(userId)}
        >
          Record
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Billing" description="What each user has been charged, paid and still owes." />
      <Panel flush>
        <FilterBar>
          <SearchFilter
            label="Name or email"
            value={search.search}
            onChange={(value) => filter({ search: value })}
          />
          <SelectFilter
            label="Balance"
            anyLabel="All balances"
            value={search.filter}
            options={[
              { value: 'outstanding', label: 'Owes money' },
              { value: 'credit', label: 'Has credit' },
              { value: 'settled', label: 'Settled' },
            ]}
            onChange={(value) => filter({ filter: value })}
          />
        </FilterBar>
        <DataTable
          label="Balances"
          query={balances}
          columns={columns}
          rowKey={({ userId }) => userId}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          empty={<EmptyState title="No user matches">Try another name or clear the filter.</EmptyState>}
        />
      </Panel>
      <RecordPaymentDialog
        open={payingId !== null}
        userId={payingId ?? undefined}
        onOpenChange={(open) => !open && setPayingId(null)}
      />
    </>
  );
}
