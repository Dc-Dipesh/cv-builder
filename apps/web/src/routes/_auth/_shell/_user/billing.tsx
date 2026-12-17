import { formatMoney } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { PageHeader } from '@/components/layout/page-header';
import { LoadError } from '@/components/layout/data-table';
import { TextLink } from '@/components/layout/text-link';
import { BalanceStats } from '@/features/billing/balance-stats';
import { mySummaryQuery, myTransactionsQuery } from '@/features/billing/queries';
import { TransactionsPanel } from '@/features/billing/transactions-panel';
import { transactionsSearch } from '@/schemas/search';

export const Route = createFileRoute('/_auth/_shell/_user/billing')({
  validateSearch: transactionsSearch,
  component: BillingPage,
});

function BillingPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const summary = useQuery(mySummaryQuery());
  const transactions = useQuery(myTransactionsQuery({ page: search.page, type: search.type }));
  const price = summary.data?.currentPriceMinor;

  return (
    <>
      <PageHeader
        title="Billing"
        description={
          price == null
            ? undefined
            : `${formatMoney(price)} per CV, charged at its first download. Edits and later downloads are free.`
        }
      />
      <div className="space-y-6">
        {summary.error && !summary.data ? (
          <LoadError
            message={summary.error.message}
            onRetry={() => void summary.refetch()}
          />
        ) : (
          <BalanceStats balance={summary.data} />
        )}
        <TransactionsPanel
          query={transactions}
          type={search.type}
          onTypeChange={(type) => void navigate({ search: { type } })}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          renderLink={({ cvId }, label) =>
            cvId ? (
              <TextLink to="/cvs/$cvId" params={{ cvId }}>
                {label}
              </TextLink>
            ) : (
              label
            )
          }
          emptyText="A charge appears here when you download a CV for the first time, and payments once your administrator has recorded them."
        />
      </div>
    </>
  );
}
