import { type ChargeStatus, formatMoney } from '@europass/shared';
import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';

/** Amber when something is owed, plain when nothing is. */
export function Owed({ amountMinor, className }: { amountMinor: number; className?: string }) {
  return (
    <span
      className={cn(
        'tabular-nums',
        amountMinor > 0 ? 'font-medium text-owed' : 'text-muted-foreground',
        className,
      )}
    >
      {formatMoney(amountMinor)}
    </span>
  );
}

const CHARGE_STATUS: Record<ChargeStatus, { label: string; className: string }> = {
  UNPAID: { label: 'Unpaid', className: 'bg-owed-wash text-owed' },
  PARTIALLY_PAID: { label: 'Part paid', className: 'bg-owed-wash text-owed' },
  PAID: { label: 'Paid', className: 'bg-good-wash text-good' },
};

export function ChargeStatusBadge({ status }: { status: ChargeStatus }) {
  const { label, className } = CHARGE_STATUS[status];
  return <Tag className={className}>{label}</Tag>;
}

export function Tag({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Badge variant="secondary" className={cn('rounded-sm font-medium', className)}>
      {children}
    </Badge>
  );
}
