import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PasswordField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { applyServerErrors } from '@/components/forms/server-errors';
import { Button } from '@/components/ui/button';
import { authService } from '@/services/auth.service';
import { startSession } from './session';

const formSchema = changePasswordSchema
  .and(z.object({ confirmation: z.string() }))
  .refine((value) => value.newPassword === value.confirmation, {
    path: ['confirmation'],
    message: 'The two passwords do not match',
  });
type FormValues = z.infer<typeof formSchema>;

const EMPTY: FormValues = { currentPassword: '', newPassword: '', confirmation: '' };

interface ChangePasswordFormProps {
  currentLabel?: string;
  onChanged: () => void;
}

export function ChangePasswordForm({
  currentLabel = 'Current password',
  onChanged,
}: ChangePasswordFormProps) {
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: EMPTY });
  const [problem, setProblem] = useState<unknown>(null);
  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }: FormValues) =>
      authService.changePassword({ currentPassword, newPassword }),
    onMutate: () => setProblem(null),
    onSuccess: (session) => {
      startSession(session);
      form.reset(EMPTY);
      onChanged();
    },
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="max-w-sm space-y-4"
        onSubmit={form.handleSubmit((values) => change.mutate(values))}
      >
        <PasswordField<FormValues>
          name="currentPassword"
          label={currentLabel}
          autoComplete="current-password"
        />
        <PasswordField<FormValues>
          name="newPassword"
          label="New password"
          autoComplete="new-password"
          hint="At least 10 characters, with upper and lower case letters and a number."
        />
        <PasswordField<FormValues>
          name="confirmation"
          label="Repeat the new password"
          autoComplete="new-password"
        />
        <FormError error={problem} />
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Changing password' : 'Change password'}
        </Button>
      </form>
    </FormProvider>
  );
}
