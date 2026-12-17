import { zodResolver } from '@hookform/resolvers/zod';
import { type ResetPasswordInput, resetPasswordSchema, type User } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { FormError } from '@/components/forms/form-error';
import { applyServerErrors } from '@/components/forms/server-errors';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usersService } from '@/services/users.service';
import { PasswordFields, SignInDetails } from './password-fields';

interface ResetPasswordDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResetPasswordDialog({ user, open, onOpenChange }: ResetPasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && <ResetPassword user={user} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ResetPassword({ user, onClose }: { user: User; onClose: () => void }) {
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', mustChangePassword: true },
  });
  const [problem, setProblem] = useState<unknown>(null);
  const reset = useMutation({
    mutationFn: async (values: ResetPasswordInput) => {
      await usersService.resetPassword(user.id, values);
      return values.password;
    },
    onMutate: () => setProblem(null),
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  if (reset.data) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Password reset</DialogTitle>
          <DialogDescription>
            {user.fullName} has been signed out everywhere. Pass these details on. The password will
            not be shown again.
          </DialogDescription>
        </DialogHeader>
        <SignInDetails email={user.email} password={reset.data} />
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </>
    );
  }
  return (
    <FormProvider {...form}>
      <form
        noValidate
        autoComplete="off"
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => reset.mutate(values))}
      >
        <DialogHeader>
          <DialogTitle>Reset password for {user.fullName}</DialogTitle>
          <DialogDescription>The old password stops working straight away.</DialogDescription>
        </DialogHeader>
        <PasswordFields />
        <FormError error={problem} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={reset.isPending}>
            {reset.isPending ? 'Resetting password' : 'Reset password'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
