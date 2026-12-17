import { cn } from 'cn';

interface DetailListProps {
  items: { label: string; value: React.ReactNode }[];
  className?: string;
}

export function DetailList({ items, className }: DetailListProps) {
  return (
    <dl className={cn('grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
