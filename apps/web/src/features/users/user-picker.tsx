import type { UserBalanceRow } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { Owed } from '@/components/billing/money';
import { LoadError } from '@/components/layout/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { balancesQuery } from '@/features/billing/queries';
import { useDebouncedValue } from '@/hooks/use-debounced-value';

/** Finds the person a payment came from. Those who owe the most come first. */
export function UserPicker({ onPick }: { onPick: (user: UserBalanceRow) => void }) {
  const id = useId();
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 250);
  const { data, error, refetch } = useQuery(
    balancesQuery({ page: 1, pageSize: 6, search: search || undefined }),
  );
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Who paid?</Label>
      <Input
        id={id}
        type="search"
        autoFocus
        autoComplete="off"
        placeholder="Name or email"
        value={text}
        maxLength={120}
        onChange={(event) => setText(event.target.value)}
      />
      {error && !data ? (
        <LoadError message={error.message} onRetry={() => void refetch()} />
      ) : (
        <ul aria-label="Matching users" className="divide-y rounded-md border">
          {!data &&
            Array.from({ length: 4 }, (_, index) => (
              <li key={index} className="px-3 py-3.5">
                <Skeleton className="h-4 w-40" />
              </li>
            ))}
          {data?.items.map((user) => (
            <li key={user.userId}>
              <button
                type="button"
                onClick={() => onPick(user)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{user.fullName}</span>
                  <span className="block truncate text-sm text-muted-foreground">{user.email}</span>
                </span>
                <Owed amountMinor={user.outstandingMinor} className="text-sm whitespace-nowrap" />
              </button>
            </li>
          ))}
          {data?.total === 0 && (
            <li className="px-3 py-3 text-muted-foreground">No user matches “{search}”.</li>
          )}
        </ul>
      )}
    </div>
  );
}
