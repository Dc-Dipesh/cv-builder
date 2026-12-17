import { zodResolver } from '@hookform/resolvers/zod';
import { DEFAULT_CURRENCY, formatMoney, type Pricing } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { TextField } from '@/components/forms/fields';
import { ConfirmDialog } from '@/components/layout/confirm-dialog';
import { Button } from '@/components/ui/button';
import { moneyText } from '@/schemas/money';
import { pricingService } from '@/services/billing.service';

const schema = z.object({
  amountMinor: moneyText({ allowZero: true }),
  note: z.string().trim().max(300, 'Use at most 300 characters'),
});
type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export function PriceForm({ current }: { current: Pricing | null }) {
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { amountMinor: '', note: '' },
  });
  const [pending, setPending] = useState<FormOutput | null>(null);
  const update = useMutation({
    mutationFn: ({ amountMinor, note }: FormOutput) =>
      pricingService.update({ amountMinor, note: note || undefined }),
    onSuccess: ({ amountMinor }) => {
      toast.success(`The price per CV is now ${formatMoney(amountMinor)}`);
      setPending(null);
      form.reset();
    },
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="grid max-w-2xl items-start gap-4 sm:grid-cols-[12rem_1fr]"
        onSubmit={form.handleSubmit((values) => {
          if (values.amountMinor === current?.amountMinor) {
            form.setError('amountMinor', { message: 'This is already the price' });
          } else {
            setPending(values);
          }
        })}
      >
        <TextField<FormInput>
          name="amountMinor"
          label={`New price (${DEFAULT_CURRENCY})`}
          inputMode="decimal"
          autoComplete="off"
          maxLength={16}
        />
        <TextField<FormInput>
          name="note"
          label="Reason (optional)"
          maxLength={300}
          autoComplete="off"
        />
        <div className="sm:col-span-2">
          <Button type="submit">Change price</Button>
        </div>
      </form>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
          update.reset();
        }}
        title={`Charge ${formatMoney(pending?.amountMinor ?? 0)} per CV from now on?`}
        confirmLabel="Change price"
        isPending={update.isPending}
        error={update.error}
        onConfirm={() => pending && update.mutate(pending)}
      >
        <p>
          The new price applies to every CV downloaded for the first time after this. Earlier charges
          keep the price they were made at.
        </p>
      </ConfirmDialog>
    </FormProvider>
  );
}
