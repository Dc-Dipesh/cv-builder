import { cn } from 'cn';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { useEditor } from './editor-context';

export function useSaveState() {
  const { queue } = useEditor();
  return useSyncExternalStore(queue.subscribe, queue.getState);
}

export function SaveStatus({ className }: { className?: string }) {
  const { queue } = useEditor();
  const state = useSaveState();
  if (state.status === 'error') {
    return (
      <div role="alert" className={cn('flex items-center gap-2 text-sm', className)}>
        <span className="text-destructive" title={state.message}>
          {state.willRetry ? 'Not saved. Trying again soon.' : `Not saved. ${state.message}`}
        </span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => void queue.flush().catch(() => undefined)}
        >
          Try now
        </Button>
      </div>
    );
  }
  const text = { saved: 'Saved', pending: 'Editing', saving: 'Saving', conflict: 'Not saved' }[
    state.status
  ];
  return (
    <p role="status" className={cn('text-sm whitespace-nowrap text-muted-foreground', className)}>
      {text}
    </p>
  );
}
