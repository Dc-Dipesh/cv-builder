import type { RoleName } from '@europass/shared';
import { Tag } from '@/components/billing/money';

export function UserTags({ role, isActive }: { role?: RoleName; isActive: boolean }) {
  return (
    <>
      {role === 'ADMIN' && <Tag className="bg-accent text-accent-foreground">Administrator</Tag>}
      {!isActive && <Tag>Inactive</Tag>}
    </>
  );
}
