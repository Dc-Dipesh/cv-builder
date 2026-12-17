import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AdminUserBilling,
  calendarDateSchema,
  DEFAULT_CURRENCY,
  formatMoney,
  minorToDecimalString,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentDetail,
  parseMoneyToMinor,
} from '@europass/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Owed } from '@/components/billing/money';
import { SelectField, TextareaField, TextField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { applyServerErrors } from '@/components/forms/server-errors';
import { LoadError } from '@/components/layout/data-table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { userBillingQuery } from '@/features/billing/queries';
import { UserPicker } from '@/features/users/user-picker';
import { moneyText } from '@/schemas/money';
import { paymentsService } from '@/services/billing.service';
import { formatDate, today } from '@/utils/dates';
import { createId } from '@/utils/id';
import { previewAllocation, readManualAllocation } from './allocation';

interface RecordPaymentDialogProps {
  open: boolean;
  /** Whose payment it is, when that is already known. */
  userId?: string;
  onOpenChange: (open: boolean) => void;
}

export function RecordPaymentDialog({ open, userId, onOpenChange }: RecordPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        {open && <RecordPayment fixedUserId={userId} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function RecordPayment({ fixedUserId, onClose }: { fixedUserId?: string; onClose: () => void }) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const userId = fixedUserId ?? pickedId;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Record a payment</DialogTitle>
        <DialogDescription>
          For money you have already received. A recorded payment is permanent.
        </DialogDescription>
      </DialogHeader>
      {userId ? (
        <PaymentFor
          key={userId}
          userId={userId}
          onChangeUser={fixedUserId ? undefined : () => setPickedId(null)}
          onClose={onClose}
        />
      ) : (
        <UserPicker onPick={(user) => setPickedId(user.userId)} />
      )}
    </>
  );
}

interface PaymentForProps {
  userId: string;
  onChangeUser?: () => void;
  onClose: () => void;
}

function PaymentFor({ userId, onChangeUser, onClose }: PaymentForProps) {
  const { data, error, refetch } = useQuery(userBillingQuery(userId));
  if (error && !data) return <LoadError message={error.message} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-72 w-full" />;
  return (
    <>
      <div className="flex items-center justify-between gap-4 rounded-md bg-muted px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{data.user.fullName}</p>
          <p className="text-sm text-muted-foreground">
            Owes <Owed amountMinor={data.outstandingMinor} />
            {data.unappliedCreditMinor > 0 && (
              <>, has {formatMoney(data.unappliedCreditMinor)} credit</>
            )}
          </p>
        </div>
        {onChangeUser && (
          <Button variant="outline" size="sm" onClick={onChangeUser}>
            Change
          </Button>
        )}
      </div>
      <PaymentForm billing={data} onClose={onClose} />
    </>
  );
}

const paymentForm = z.object({
  amountMinor: moneyText(),
  method: z.enum(PAYMENT_METHODS, 'Choose how it was paid'),
  receivedOn: calendarDateSchema.refine((value) => value <= today(), 'Choose today or earlier'),
  referenceNumber: z.string().trim().max(120, 'Use at most 120 characters'),
  notes: z.string().trim().max(1000, 'Use at most 1000 characters'),
});
type FormInput = z.input<typeof paymentForm>;
type FormOutput = z.output<typeof paymentForm>;

const METHOD_OPTIONS = PAYMENT_METHODS.map((value) => ({
  value,
  label: PAYMENT_METHOD_LABELS[value],
}));

function PaymentForm({ billing, onClose }: { billing: AdminUserBilling; onClose: () => void }) {
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(paymentForm),
    defaultValues: {
      amountMinor: '',
      // Left empty on purpose, so that nobody records the wrong method by not looking.
      method: undefined,
      receivedOn: today(),
      referenceNumber: '',
      notes: '',
    },
  });
  // One key for this form, so a double click or a retry after a lost answer records it only once.
  const [idempotencyKey] = useState(createId);
  const [isManual, setIsManual] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<unknown>(null);

  const amountMinor = parseMoneyToMinor(useWatch({ control: form.control, name: 'amountMinor' })) ?? 0;
  const manual = isManual
    ? readManualAllocation(typed, billing.openCharges, amountMinor)
    : { ok: true as const, allocations: [] };
  const preview = manual.ok
    ? previewAllocation(amountMinor, billing.openCharges, manual.allocations)
    : null;

  const create = useMutation({
    mutationFn: ({ referenceNumber, notes, ...values }: FormOutput) =>
      paymentsService.create({
        ...values,
        userId: billing.user.id,
        currency: DEFAULT_CURRENCY,
        referenceNumber: referenceNumber || undefined,
        notes: notes || undefined,
        idempotencyKey,
        allocations: manual.ok && manual.allocations.length > 0 ? manual.allocations : undefined,
      }),
    onMutate: () => setProblem(null),
    onSuccess: (payment: PaymentDetail) => {
      toast.success(`${formatMoney(payment.amountMinor)} from ${payment.user.fullName} recorded`);
      onClose();
    },
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => {
          if (manual.ok) create.mutate(values);
        })}
      >
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <TextField<FormInput>
              name="amountMinor"
              label={`Amount (${DEFAULT_CURRENCY})`}
              inputMode="decimal"
              autoComplete="off"
              maxLength={16}
              autoFocus
            />
            {billing.outstandingMinor > 0 && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() =>
                  form.setValue('amountMinor', minorToDecimalString(billing.outstandingMinor), {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              >
                Use the full balance
              </Button>
            )}
          </div>
          <SelectField<FormInput> name="method" label="Method" options={METHOD_OPTIONS} />
          <TextField<FormInput> name="receivedOn" label="Received on" type="date" max={today()} />
          <TextField<FormInput>
            name="referenceNumber"
            label="Reference number (optional)"
            autoComplete="off"
            maxLength={120}
          />
        </div>
        <TextareaField<FormInput> name="notes" label="Notes (optional)" rows={2} maxLength={1000} />

        {billing.openCharges.length > 0 && (
          <fieldset className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <legend className="text-sm font-medium">Charges it pays</legend>
              <Label className="font-normal text-muted-foreground">
                Choose amounts myself
                <Switch checked={isManual} onCheckedChange={setIsManual} />
              </Label>
            </div>
            <ul className="max-h-60 divide-y overflow-y-auto rounded-md border">
              {billing.openCharges.map((charge) => {
                const applied = preview?.applied.get(charge.id) ?? 0;
                return (
                  <li key={charge.id} className="flex items-center justify-between gap-4 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate">{charge.cvTitle}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(charge.createdAt)}, {formatMoney(charge.remainingMinor)} left
                      </p>
                    </div>
                    {isManual ? (
                      <Input
                        aria-label={`Amount for ${charge.cvTitle}`}
                        inputMode="decimal"
                        placeholder="0.00"
                        maxLength={16}
                        value={typed[charge.id] ?? ''}
                        onChange={(event) =>
                          setTyped((previous) => ({ ...previous, [charge.id]: event.target.value }))
                        }
                        className="w-28 text-right tabular-nums"
                      />
                    ) : (
                      <span className="text-sm whitespace-nowrap tabular-nums">
                        {applied > 0 ? formatMoney(applied) : <span aria-label="Nothing">–</span>}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {!manual.ok ? (
            <span className="text-destructive">{manual.message}</span>
          ) : amountMinor === 0 ? (
            'A payment goes to the oldest charges first.'
          ) : preview && preview.creditMinor > 0 ? (
            `${formatMoney(preview.creditMinor)} is more than they owe. It stays as credit and pays for their next CV.`
          ) : (
            `They will still owe ${formatMoney(billing.outstandingMinor - amountMinor)}.`
          )}
        </p>

        <FormError error={problem} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending || !manual.ok}>
            {create.isPending ? 'Recording payment' : 'Record payment'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
