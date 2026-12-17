import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { HandCoins, KeyRound, Pencil, Power } from 'lucide-react';
import { useState } from 'react';
import { DetailList } from '@/components/layout/detail-list';
import { LoadError } from '@/components/layout/data-table';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { BalanceStats } from '@/features/billing/balance-stats';
import { userBillingQuery, userTransactionsQuery } from '@/features/billing/queries';
import { TransactionsPanel } from '@/features/billing/transactions-panel';
import { UserCvsPanel } from '@/features/cvs/user-cvs-panel';
import { RecordPaymentDialog } from '@/features/payments/record-payment-dialog';
import { EditUserDialog } from '@/features/users/edit-user-dialog';
import { userQuery } from '@/features/users/queries';
import { ResetPasswordDialog } from '@/features/users/reset-password-dialog';
import { StatusDialog } from '@/features/users/status-dialog';
import { UserTags } from '@/features/users/user-tags';
import { useSessionUser } from '@/features/auth/session';
import { transactionsSearch } from '@/schemas/search';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/users/$userId')({
  validateSearch: transactionsSearch,
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(userQuery(params.userId)),
  component: UserPage,
});

type OpenDialog = 'edit' | 'password' | 'status' | 'payment' | null;

function UserPage() {
  const { userId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const user = useQuery(userQuery(userId)).data ?? loaded;
  const billing = useQuery(userBillingQuery(userId));
  const transactions = useQuery(userTransactionsQuery(userId, search));
  const isSelf = useSessionUser().id === userId;
  // Administrators have no CVs or bills, unless they used to be ordinary users.
  const hasAccount = user.role === 'USER' || (billing.data?.totalCvs ?? 0) > 0;
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const dialogProps = (name: OpenDialog) => ({
    open: dialog === name,
    onOpenChange: (open: boolean) => setDialog(open ? name : null),
  });

  return (
    <>
      <PageHeader
        title={user.fullName}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {user.email}
            <UserTags role={user.role} isActive={user.isActive} />
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setDialog('edit')}>
              <Pencil aria-hidden /> Edit
            </Button>
            {!isSelf && (
              <>
                <Button variant="outline" onClick={() => setDialog('password')}>
                  <KeyRound aria-hidden /> Reset password
                </Button>
                <Button variant="outline" onClick={() => setDialog('status')}>
                  <Power aria-hidden /> {user.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </>
            )}
            {hasAccount && (
              <Button onClick={() => setDialog('payment')}>
                <HandCoins aria-hidden /> Record payment
              </Button>
            )}
          </>
        }
      />
      <div className="space-y-6">
        {hasAccount &&
          (billing.error && !billing.data ? (
            <LoadError message={billing.error.message} onRetry={() => void billing.refetch()} />
          ) : (
            <BalanceStats balance={billing.data} />
          ))}
        <Panel heading="Profile">
          <DetailList
            items={[
              { label: 'Phone', value: user.phone || 'Not given' },
              {
                label: 'Last sign-in',
                value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never',
              },
              { label: 'Created', value: formatDateTime(user.createdAt) },
              ...(user.mustChangePassword
                ? [{ label: 'Password', value: 'Temporary, to be replaced at the next sign-in' }]
                : []),
            ]}
          />
        </Panel>
        {hasAccount && (
          <>
            <UserCvsPanel userId={userId} />
            <TransactionsPanel
              query={transactions}
              type={search.type}
              onTypeChange={(type) => void navigate({ search: { type }, resetScroll: false })}
              onPageChange={(page) =>
                void navigate({ search: (previous) => ({ ...previous, page }), resetScroll: false })
              }
              renderLink={({ type, id, cvId }, label) =>
                type === 'PAYMENT' ? (
                  <TextLink to="/admin/payments/$paymentId" params={{ paymentId: id }}>
                    {label}
                  </TextLink>
                ) : cvId ? (
                  <TextLink to="/admin/cvs/$cvId" params={{ cvId }}>
                    {label}
                  </TextLink>
                ) : (
                  label
                )
              }
              emptyText="Charges appear at the first download of each CV, and payments when you record them."
            />
          </>
        )}
      </div>
      <EditUserDialog user={user} {...dialogProps('edit')} />
      <ResetPasswordDialog user={user} {...dialogProps('password')} />
      <StatusDialog user={user} {...dialogProps('status')} />
      <RecordPaymentDialog userId={userId} {...dialogProps('payment')} />
    </>
  );
}
