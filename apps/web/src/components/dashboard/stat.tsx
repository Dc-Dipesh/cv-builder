import { cn } from 'cn';
import { Skeleton } from '@/components/ui/skeleton';

/** A row of figures sharing one sheet, divided by hairlines. */
export function StatRow({ children }: { children: React.ReactNode }) {
  return (
    <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {children}
    </dl>
  );
}

interface StatProps {
  label: string;
  /** Undefined while loading. */
  value: string | undefined;
  note?: React.ReactNode;
  owed?: boolean;
}

export function Stat({ label, value, note, owed }: StatProps) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn('mt-1 text-xl font-semibold tracking-tight', owed && 'text-owed')}>
        {value ?? <Skeleton className="my-1 h-5 w-24" />}
      </dd>
      {note && <dd className="mt-0.5 text-sm text-muted-foreground">{note}</dd>}
    </div>
  );
}
