import type { CvSummary } from '@europass/shared';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/layout/confirm-dialog';
import { cvsService } from '@/services/cvs.service';

interface RemoveCvDialogProps {
  cv: CvSummary | null;
  onClose: () => void;
}

/** Drafts are deleted. Billed CVs are archived, because their charge has to stay traceable. */
export function RemoveCvDialog({ cv, onClose }: RemoveCvDialogProps) {
  const isBilled = cv?.firstDownloadedAt != null;
  const remove = useMutation({
    mutationFn: cvsService.remove,
    onSuccess: ({ outcome }) => {
      toast.success(outcome === 'archived' ? 'CV archived' : 'CV deleted');
      onClose();
    },
  });
  return (
    <ConfirmDialog
      open={cv !== null}
      onOpenChange={(open) => {
        if (open) return;
        remove.reset();
        onClose();
      }}
      title={isBilled ? `Archive “${cv.title}”?` : `Delete “${cv?.title ?? ''}”?`}
      confirmLabel={isBilled ? 'Archive' : 'Delete'}
      destructive={!isBilled}
      isPending={remove.isPending}
      error={remove.error}
      onConfirm={() => cv && remove.mutate(cv.id)}
    >
      <p>
        {isBilled
          ? 'It leaves your list but is not lost. You can restore it from the archive. Its charge stays on your bill.'
          : 'The draft and everything in it is deleted for good. It was never downloaded, so there is nothing to pay.'}
      </p>
    </ConfirmDialog>
  );
}
