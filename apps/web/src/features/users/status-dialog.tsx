import type { User } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/layout/confirm-dialog';
import { usersService } from '@/services/users.service';

interface StatusDialogProps {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StatusDialog({ user, open, onOpenChange }: StatusDialogProps) {
  const change = useMutation({
    mutationFn: () => usersService.setStatus(user.id, !user.isActive),
    onSuccess: ({ fullName, isActive }) => {
      toast.success(isActive ? `${fullName} can sign in again` : `${fullName} is deactivated`);
      onOpenChange(false);
    },
  });
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        change.reset();
        onOpenChange(next);
      }}
      title={user.isActive ? `Deactivate ${user.fullName}?` : `Activate ${user.fullName}?`}
      confirmLabel={user.isActive ? 'Deactivate' : 'Activate'}
      destructive={user.isActive}
      isPending={change.isPending}
      error={change.error}
      onConfirm={() => change.mutate()}
    >
      {user.isActive ? (
        <p>
          They are signed out now and cannot sign in until you activate them again. Their CVs,
          charges and payments stay as they are.
        </p>
      ) : (
        <p>They can sign in again with their existing password.</p>
      )}
    </ConfirmDialog>
  );
}
