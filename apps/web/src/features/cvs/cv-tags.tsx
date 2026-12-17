import type { CvSummary } from '@europass/shared';
import { Tag } from '@/components/billing/money';

export function CvStatusTag({ cv }: { cv: Pick<CvSummary, 'status' | 'archivedAt'> }) {
  if (cv.archivedAt) return <Tag>Archived</Tag>;
  return cv.status === 'DOWNLOADED' ? (
    <Tag className="bg-good-wash text-good">Downloaded</Tag>
  ) : (
    <Tag className="bg-accent text-accent-foreground">Draft</Tag>
  );
}

export function TemplateName({ template }: { template: CvSummary['template'] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-[2px]"
        style={{ background: template.accentColor }}
      />
      {template.name}
    </span>
  );
}
