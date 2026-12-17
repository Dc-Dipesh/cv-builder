import { zodResolver } from '@hookform/resolvers/zod';
import { type CreateUserInput, createUserSchema, type User } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { FormError } from '@/components/forms/form-error';
import { applyServerErrors } from '@/components/forms/server-errors';
import { TextLink } from '@/components/layout/text-link';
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
import { ProfileFields } from './profile-fields';

const EMPTY: CreateUserInput = {
  fullName: '',
  email: '',
  phone: '',
  role: 'USER',
  password: '',
  mustChangePassword: true,
};

export function CreateUserDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        {open && <CreateUser onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function CreateUser({ onClose }: { onClose: () => void }) {
  const [created, setCreated] = useState<{ user: User; password: string } | null>(null);
  if (!created) return <CreateUserForm onCreated={setCreated} onCancel={onClose} />;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{created.user.fullName} can now sign in</DialogTitle>
        <DialogDescription>
          Pass these details on. The password will not be shown again.
        </DialogDescription>
      </DialogHeader>
      <SignInDetails email={created.user.email} password={created.password} />
      <DialogFooter className="items-center gap-4">
        <TextLink to="/admin/users/$userId" params={{ userId: created.user.id }}>
          Open profile
        </TextLink>
        <Button onClick={onClose}>Done</Button>
      </DialogFooter>
    </>
  );
}

function CreateUserForm({
  onCreated,
  onCancel,
}: {
  onCreated: (result: { user: User; password: string }) => void;
  onCancel: () => void;
}) {
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: EMPTY,
  });
  const [problem, setProblem] = useState<unknown>(null);
  const create = useMutation({
    mutationFn: usersService.create,
    onMutate: () => setProblem(null),
    onSuccess: (user, { password }) => onCreated({ user, password }),
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        autoComplete="off"
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          create.mutate({ ...values, phone: values.phone || undefined }),
        )}
      >
        <DialogHeader>
          <DialogTitle>New user</DialogTitle>
          <DialogDescription>
            They can sign in as soon as you pass on the password.
          </DialogDescription>
        </DialogHeader>
        <ProfileFields />
        <PasswordFields />
        <FormError error={problem} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Creating user' : 'Create user'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
