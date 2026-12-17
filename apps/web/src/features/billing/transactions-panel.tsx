import { formatMoney, PAYMENT_METHOD_LABELS, type Paginated, type Transaction } from '@europass/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { ChargeStatusBadge } from '@/components/billing/money';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import { FilterBar, SelectFilter } from '@/components/layout/filters';
import { Panel } from '@/components/layout/panel';
import { formatCalendarDate, formatDate } from '@/utils/dates';

interface TransactionsPanelProps {
  query: UseQueryResult<Paginated<Transaction>>;
  type: Transaction['type'] | undefined;
  onTypeChange: (type: Transaction['type'] | undefined) => void;
  onPageChange: (page: number) => void;
  /** Links each row to its CV or payment. Differs between the admin and the user area. */
  renderLink: (transaction: Transaction, label: string) => React.ReactNode;
  emptyText: string;
}

function describe(transaction: Transaction): string {
  return transaction.type === 'CHARGE'
    ? (transaction.cvTitle ?? 'CV')
    : `${transaction.paymentMethod ? PAYMENT_METHOD_LABELS[transaction.paymentMethod] : 'Payment'}`;
}

/** Charges and payments in one list, newest first. */
export function TransactionsPanel({
  query,
  type,
  onTypeChange,
  onPageChange,
  renderLink,
  emptyText,
}: TransactionsPanelProps) {
  const columns: Column<Transaction>[] = [
    {
      header: 'Date',
      className: 'whitespace-nowrap',
      cell: ({ occurredAt, receivedOn }) =>
        receivedOn ? formatCalendarDate(receivedOn) : formatDate(occurredAt),
    },
    {
      header: 'Details',
      cell: (transaction) => (
        <>
          <p>
            <span className="text-muted-foreground">
              {transaction.type === 'CHARGE' ? 'Charge for ' : 'Payment by '}
            </span>
            {renderLink(transaction, describe(transaction))}
          </p>
          {transaction.referenceNumber && (
            <p className="text-sm break-all text-muted-foreground">
              Reference {transaction.referenceNumber}
            </p>
          )}
        </>
      ),
    },
    {
      header: 'Status',
      className: 'hidden sm:table-cell',
      cell: ({ chargeStatus, amountMinor, appliedMinor }) =>
        chargeStatus ? (
          <ChargeStatusBadge status={chargeStatus} />
        ) : (
          <span className="text-sm text-muted-foreground">
            {appliedMinor < amountMinor
              ? `${formatMoney(amountMinor - appliedMinor)} is credit`
              : 'Applied'}
          </span>
        ),
    },
    // One amount column on phones, where "Charge for" and "Payment by" already tell them apart.
    {
      header: 'Amount',
      numeric: true,
      className: 'whitespace-nowrap sm:hidden',
      cell: ({ amountMinor, chargeStatus }) => (
        <>
          <p>{formatMoney(amountMinor)}</p>
          {chargeStatus && <ChargeStatusBadge status={chargeStatus} />}
        </>
      ),
    },
    {
      header: 'Charged',
      numeric: true,
      className: 'hidden whitespace-nowrap sm:table-cell',
      cell: (transaction) =>
        transaction.type === 'CHARGE' ? formatMoney(transaction.amountMinor) : '',
    },
    {
      header: 'Paid',
      numeric: true,
      className: 'hidden whitespace-nowrap sm:table-cell',
      cell: (transaction) =>
        transaction.type === 'PAYMENT' ? formatMoney(transaction.amountMinor) : '',
    },
  ];
  return (
    <Panel heading="Charges and payments" flush>
      <FilterBar>
        <SelectFilter
          label="Show"
          anyLabel="Charges and payments"
          value={type}
          options={[
            { value: 'CHARGE', label: 'Charges only' },
            { value: 'PAYMENT', label: 'Payments only' },
          ]}
          onChange={onTypeChange}
        />
      </FilterBar>
      <DataTable
        label="Charges and payments"
        query={query}
        columns={columns}
        rowKey={({ type: kind, id }) => `${kind}-${id}`}
        onPageChange={onPageChange}
        empty={<EmptyState title="Nothing here yet">{emptyText}</EmptyState>}
      />
    </Panel>
  );
}
