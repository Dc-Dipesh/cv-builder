import { zodResolver } from '@hookform/resolvers/zod';
import { createUserSchema, type User } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';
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
import { ProfileFields, type ProfileValues } from './profile-fields';

const schema = createUserSchema.pick({ fullName: true, email: true, phone: true, role: true });

interface EditUserDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditUserDialog({ user, open, onOpenChange }: EditUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && <EditUserForm user={user} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditUserForm({ user, onClose }: { user: User; onClose: () => void }) {
  const form = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? '',
      role: user.role,
    },
  });
  const [problem, setProblem] = useState<unknown>(null);
  const update = useMutation({
    mutationFn: (values: ProfileValues) => usersService.update(user.id, values),
    onMutate: () => setProblem(null),
    onSuccess: () => {
      toast.success('Changes saved');
      onClose();
    },
    onError: (error) => setProblem(applyServerErrors(form, error)),
  });

  return (
    <FormProvider {...form}>
      <form
        noValidate
        autoComplete="off"
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => update.mutate(values))}
      >
        <DialogHeader>
          <DialogTitle>Edit {user.fullName}</DialogTitle>
          <DialogDescription>
            A new email address is also the new sign-in name. Changing the role signs them out.
          </DialogDescription>
        </DialogHeader>
        <ProfileFields />
        <FormError error={problem} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? 'Saving' : 'Save changes'}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
