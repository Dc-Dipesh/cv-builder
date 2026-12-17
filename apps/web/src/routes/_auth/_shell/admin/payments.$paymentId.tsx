import { formatMoney, PAYMENT_METHOD_LABELS } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { DetailList } from '@/components/layout/detail-list';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { paymentQuery } from '@/features/billing/queries';
import { formatCalendarDate, formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/payments/$paymentId')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(paymentQuery(params.paymentId)),
  component: PaymentPage,
});

function PaymentPage() {
  const { paymentId } = Route.useParams();
  const loaded = Route.useLoaderData();
  const payment = useQuery(paymentQuery(paymentId)).data ?? loaded;
  return (
    <>
      <PageHeader
        title={`${formatMoney(payment.amountMinor)} from ${payment.user.fullName}`}
        description={`Received ${formatCalendarDate(payment.receivedOn)}`}
      />
      <div className="space-y-6">
        <Panel heading="Payment">
          <DetailList
            items={[
              {
                label: 'From',
                value: (
                  <TextLink to="/admin/users/$userId" params={{ userId: payment.user.id }}>
                    {payment.user.fullName}
                  </TextLink>
                ),
              },
              { label: 'Method', value: PAYMENT_METHOD_LABELS[payment.method] },
              { label: 'Reference number', value: payment.referenceNumber ?? 'Not given' },
              { label: 'Recorded by', value: payment.recordedBy.fullName },
              { label: 'Recorded on', value: formatDateTime(payment.createdAt) },
              { label: 'Credit left', value: formatMoney(payment.unappliedMinor) },
            ]}
          />
          {payment.notes && (
            <div className="mt-4">
              <h3 className="text-sm font-normal text-muted-foreground">Notes</h3>
              <p className="mt-0.5 max-w-prose break-words whitespace-pre-line">{payment.notes}</p>
            </div>
          )}
        </Panel>
        <Panel heading="Charges it paid" flush>
          {payment.allocations.length === 0 ? (
            <p className="px-5 pb-5 text-muted-foreground">
              None yet. The whole amount is credit and pays for the next CV.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">CV</TableHead>
                  <TableHead className="hidden sm:table-cell">Applied on</TableHead>
                  <TableHead className="text-right">Charge</TableHead>
                  <TableHead className="pr-5 text-right">From this payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payment.allocations.map((allocation) => (
                  <TableRow key={allocation.id}>
                    <TableCell className="py-3 pl-5 whitespace-normal">
                      <TextLink to="/admin/cvs/$cvId" params={{ cvId: allocation.cvId }}>
                        {allocation.cvTitle}
                      </TextLink>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {formatDateTime(allocation.createdAt)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatMoney(allocation.chargeAmountMinor)}
                    </TableCell>
                    <TableCell className="pr-5 text-right tabular-nums">
                      {formatMoney(allocation.amountMinor)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>
    </>
  );
}
