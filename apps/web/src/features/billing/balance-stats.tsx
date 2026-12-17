import { type Balance, formatMoney } from '@europass/shared';
import { Stat, StatRow } from '@/components/dashboard/stat';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function BalanceStats({ balance }: { balance: Balance | undefined }) {
  const money = (amountMinor: number | undefined) =>
    amountMinor === undefined ? undefined : formatMoney(amountMinor);
  return (
    <StatRow>
      <Stat
        label="Outstanding balance"
        value={money(balance?.outstandingMinor)}
        owed={(balance?.outstandingMinor ?? 0) > 0}
        note={balance?.outstandingMinor === 0 ? 'Nothing to pay' : undefined}
      />
      <Stat
        label="Charged in total"
        value={money(balance?.totalChargedMinor)}
        note={balance && `For ${plural(balance.chargeCount, 'CV', 'CVs')}`}
      />
      <Stat label="Paid in total" value={money(balance?.totalPaidMinor)} />
      {(balance?.unappliedCreditMinor ?? 0) > 0 && (
        <Stat
          label="Credit"
          value={money(balance?.unappliedCreditMinor)}
          note="Pays for the next CV"
        />
      )}
    </StatRow>
  );
}
