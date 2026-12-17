import { AUDIT_ACTION_LABELS, type AuditLog } from '@europass/shared';
import type { Column } from '@/components/layout/data-table';
import { TextLink } from '@/components/layout/text-link';
import { formatDateTime } from '@/utils/dates';

export const actionLabel = (action: string): string =>
  action in AUDIT_ACTION_LABELS
    ? AUDIT_ACTION_LABELS[action as keyof typeof AUDIT_ACTION_LABELS]
    : action;

function Actor({ actor }: Pick<AuditLog, 'actor'>) {
  return actor ? (
    <TextLink to="/admin/users/$userId" params={{ userId: actor.id }}>
      {actor.fullName}
    </TextLink>
  ) : (
    <span className="text-muted-foreground">Not signed in</span>
  );
}

export const activityColumns: Column<AuditLog>[] = [
  {
    header: 'When',
    className: 'w-24 sm:w-auto sm:whitespace-nowrap',
    cell: ({ createdAt }) => formatDateTime(createdAt),
  },
  {
    header: 'Who',
    className: 'hidden sm:table-cell',
    cell: ({ actor }) => <Actor actor={actor} />,
  },
  {
    header: 'What',
    cell: ({ action, summary, actor }) => (
      <>
        <p className="font-medium">{actionLabel(action)}</p>
        <p className="sm:hidden">
          <Actor actor={actor} />
        </p>
        {summary !== actionLabel(action) && (
          <p className="break-words text-muted-foreground">{summary}</p>
        )}
      </>
    ),
  },
  {
    header: 'Address',
    className: 'hidden lg:table-cell',
    cell: ({ ip }) => <span className="text-muted-foreground tabular-nums">{ip}</span>,
  },
];
