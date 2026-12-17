import { CV_SECTION_LABELS, orderedSections } from '@europass/shared';
import { cn } from 'cn';
import { EyeOff } from 'lucide-react';
import { useFormState, useWatch } from 'react-hook-form';
import type { CvData } from '@europass/shared';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { type EditorSection, useCvForm } from './editor-context';
import { sectionCount } from './section-order';

export const sectionLabel = (section: EditorSection) =>
  section === 'personal' ? 'Personal information' : CV_SECTION_LABELS[section];

interface SectionNavProps {
  active: EditorSection;
  onSelect: (section: EditorSection) => void;
}

function useSections() {
  const { control } = useCvForm();
  const data = useWatch({ control }) as CvData;
  const { errors } = useFormState({ control });
  return (['personal', ...orderedSections(data)] as EditorSection[]).map((key) => ({
    key,
    label: sectionLabel(key),
    count: key === 'personal' ? 0 : sectionCount(data, key),
    isList: key !== 'personal' && key !== 'summary',
    isHidden: key !== 'personal' && data.layout.hidden.includes(key),
    hasError: Boolean(errors[key]),
  }));
}

export function SectionNav({ active, onSelect }: SectionNavProps) {
  const sections = useSections();
  return (
    <nav aria-label="CV sections" className="p-3">
      <ol className="space-y-0.5">
        {sections.map(({ key, label, count, isList, isHidden, hasError }) => (
          <li key={key}>
            <button
              type="button"
              aria-current={key === active ? 'step' : undefined}
              onClick={() => onSelect(key)}
              className={cn(
                'flex min-h-9 w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring',
                key === active && 'bg-accent font-medium text-accent-foreground hover:bg-accent',
                isHidden && 'text-muted-foreground',
              )}
            >
              <span className="min-w-0 flex-1">{label}</span>
              {hasError && (
                <span className="size-2 shrink-0 rounded-full bg-destructive">
                  <span className="sr-only">Needs a fix</span>
                </span>
              )}
              {isHidden && (
                <EyeOff className="size-4 shrink-0" aria-label="Not on the CV" role="img" />
              )}
              {count > 0 && isList && (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {count}
                  <span className="sr-only"> {count === 1 ? 'entry' : 'entries'}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The same list as a drop-down, for screens too narrow for a side column. */
export function SectionSelect({ active, onSelect }: SectionNavProps) {
  const sections = useSections();
  return (
    <Select value={active} onValueChange={(next) => onSelect(next as EditorSection)}>
      <SelectTrigger aria-label="CV section" className="w-full bg-card">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {sections.map(({ key, label, count, isList, isHidden, hasError }) => (
          <SelectItem key={key} value={key}>
            {label}
            {count > 0 && isList && ` (${count})`}
            {isHidden && ', not on the CV'}
            {hasError && ', needs a fix'}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
