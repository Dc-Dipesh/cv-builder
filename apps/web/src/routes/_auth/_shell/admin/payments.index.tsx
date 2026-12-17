import {
  formatMoney,
  type Payment,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import {
  DateRangeFilter,
  FilterBar,
  SearchFilter,
  SelectFilter,
} from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { paymentsQuery } from '@/features/billing/queries';
import { RecordPaymentDialog } from '@/features/payments/record-payment-dialog';
import { paymentsSearch } from '@/schemas/search';
import { formatCalendarDate } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/payments/')({
  validateSearch: paymentsSearch,
  component: PaymentsPage,
});

const columns: Column<Payment>[] = [
  {
    header: 'Received',
    className: 'whitespace-nowrap',
    cell: ({ id, receivedOn }) => (
      <TextLink to="/admin/payments/$paymentId" params={{ paymentId: id }}>
        {formatCalendarDate(receivedOn)}
      </TextLink>
    ),
  },
  {
    header: 'From',
    cell: ({ user }) => (
      <>
        <p>{user.fullName}</p>
        <p className="text-sm break-all text-muted-foreground">{user.email}</p>
      </>
    ),
  },
  {
    header: 'Method',
    className: 'hidden sm:table-cell',
    cell: ({ method }) => PAYMENT_METHOD_LABELS[method],
  },
  {
    header: 'Reference',
    className: 'hidden md:table-cell',
    cell: ({ referenceNumber }) => <span className="break-all">{referenceNumber}</span>,
  },
  {
    header: 'Recorded by',
    className: 'hidden lg:table-cell',
    cell: ({ recordedBy }) => recordedBy.fullName,
  },
  {
    header: 'Amount',
    numeric: true,
    className: 'whitespace-nowrap',
    cell: ({ amountMinor, unappliedMinor }) => (
      <>
        <p>{formatMoney(amountMinor)}</p>
        {unappliedMinor > 0 && (
          <p className="text-sm text-muted-foreground">{formatMoney(unappliedMinor)} is credit</p>
        )}
      </>
    ),
  },
];

function PaymentsPage() {
  const { record, ...search } = Route.useSearch();
  const navigate = Route.useNavigate();
  const payments = useQuery(paymentsQuery(search));
  const [isRecording, setIsRecording] = useState(record !== undefined);
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, page: undefined, ...next }), replace: true });

  return (
    <>
      <PageHeader
        title="Payments"
        actions={
          <Button onClick={() => setIsRecording(true)}>
            <HandCoins aria-hidden /> Record payment
          </Button>
        }
      />
      <Panel flush>
        <FilterBar>
          <SearchFilter
            label="Name, email or reference"
            value={search.search}
            onChange={(value) => filter({ search: value })}
          />
          <SelectFilter
            label="Method"
            anyLabel="All methods"
            value={search.method}
            options={PAYMENT_METHODS.map((value) => ({ value, label: PAYMENT_METHOD_LABELS[value] }))}
            onChange={(method) => filter({ method })}
          />
          <DateRangeFilter from={search.from} to={search.to} onChange={filter} />
        </FilterBar>
        <DataTable
          label="Payments"
          query={payments}
          columns={columns}
          rowKey={({ id }) => id}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          empty={
            <EmptyState title="No payments to show">
              Record a payment when you receive one, or clear the filters.
            </EmptyState>
          }
        />
      </Panel>
      <RecordPaymentDialog
        open={isRecording}
        userId={record}
        onOpenChange={(open) => {
          setIsRecording(open);
          if (!open && record) {
            void navigate({ search: (previous) => ({ ...previous, record: undefined }), replace: true });
          }
        }}
      />
    </>
  );
}
