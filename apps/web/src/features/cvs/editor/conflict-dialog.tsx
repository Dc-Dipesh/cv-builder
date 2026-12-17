import { useState } from 'react';
import { FormError } from '@/components/forms/form-error';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cvsService } from '@/services/cvs.service';
import { useEditor } from './editor-context';
import { useSaveState } from './save-status';

/** Two windows edited the same CV. Neither version is thrown away without asking. */
export function ConflictDialog({ onReload }: { onReload: () => Promise<void> }) {
  const { cvId, queue } = useEditor();
  const isOpen = useSaveState().status === 'conflict';
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (task: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    try {
      await task();
    } catch (failure) {
      setError(failure);
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <AlertDialog open={isOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>This CV was changed somewhere else</AlertDialogTitle>
          <AlertDialogDescription>
            Another tab or device has saved a newer version. Keep what you see here and replace that
            version, or load it and lose your latest changes in this window.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FormError error={error} />
        <AlertDialogFooter>
          <Button variant="outline" disabled={isBusy} onClick={() => void run(onReload)}>
            Load the other version
          </Button>
          <Button
            disabled={isBusy}
            onClick={() =>
              void run(async () => queue.overwrite((await cvsService.get(cvId)).revision))
            }
          >
            Keep this version
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
