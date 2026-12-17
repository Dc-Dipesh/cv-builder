import { type CvData, type CvListSection, emptyCvEntries } from '@europass/shared';
import { cn } from 'cn';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type FieldArray, useFieldArray } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { createId } from '@/utils/id';
import { useCvForm, useEditor } from './editor-context';
import { LIST_SECTIONS } from './list-sections';

/** All entries of one section: add, open, reorder and delete, with undo. */
export function EntryList({ section }: { section: CvListSection }) {
  const form = useCvForm();
  const { revealed } = useEditor();
  const { fields, append, move, remove } = useFieldArray({
    control: form.control,
    name: section,
    keyName: 'key',
  });
  const { addLabel, emptyHint, compact, describe } = LIST_SECTIONS[section];
  const revealedIndex = revealed?.startsWith(`${section}.`) ? Number(revealed.split('.')[1]) : -1;
  const revealedId = fields[revealedIndex]?.id;
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(
    () => new Set([revealedId ?? '', ...(fields.length === 1 ? fields.map(({ id }) => id) : [])]),
  );
  const [lastRevealed, setLastRevealed] = useState(revealed);
  if (revealed !== lastRevealed) {
    setLastRevealed(revealed);
    if (revealedId) setOpenIds(new Set([...openIds, revealedId]));
  }
  const list = useRef<HTMLUListElement>(null);
  const justAdded = useRef<string | null>(null);

  const setOpen = (id: string, isOpen: boolean) =>
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });

  // A new entry can only take the focus once it is on the page.
  useEffect(() => {
    if (!justAdded.current) return;
    const input = list.current?.querySelector<HTMLElement>(`[data-entry="${justAdded.current}"] input`);
    if (!input) return;
    justAdded.current = null;
    input.focus();
    input.scrollIntoView({ block: 'center' });
  });

  const add = () => {
    const id = createId();
    append({ id, ...emptyCvEntries[section] } as FieldArray<CvData, typeof section>, {
      shouldFocus: false,
    });
    setOpen(id, true);
    justAdded.current = id;
  };

  const removeWithUndo = (index: number, name: string) => {
    const entry = form.getValues(section)[index];
    remove(index);
    toast(`${name} deleted`, {
      duration: 8_000,
      action: {
        label: 'Undo',
        // Works on the form itself, since this list may no longer be on screen.
        onClick: () =>
          form.setValue(
            section,
            (form.getValues(section) as unknown[]).toSpliced(index, 0, entry) as CvData[typeof section],
            { shouldDirty: true },
          ),
      },
    });
  };

  return (
    <div className="space-y-4">
      {fields.length === 0 && <p className="text-muted-foreground">{emptyHint}</p>}
      <ul ref={list} className="space-y-3">
        {fields.map((field, index) => {
          const isOpen = compact || openIds.has(field.id);
          return (
            <Entry
              key={field.id}
              id={field.id}
              section={section}
              index={index}
              count={fields.length}
              compact={compact}
              isOpen={isOpen}
              describe={describe}
              onToggle={() => setOpen(field.id, !isOpen)}
              onMove={(step) => move(index, index + step)}
              onRemove={(name) => removeWithUndo(index, name)}
            />
          );
        })}
      </ul>
      <Button type="button" variant="outline" onClick={add} disabled={fields.length >= 60}>
        <Plus aria-hidden /> {addLabel}
      </Button>
    </div>
  );
}

interface EntryProps {
  id: string;
  section: CvListSection;
  index: number;
  count: number;
  compact: boolean;
  isOpen: boolean;
  describe: (data: CvData, index: number) => string;
  onToggle: () => void;
  onMove: (step: -1 | 1) => void;
  onRemove: (name: string) => void;
}

function Entry({
  id,
  section,
  index,
  count,
  compact,
  isOpen,
  describe,
  onToggle,
  onMove,
  onRemove,
}: EntryProps) {
  const form = useCvForm();
  form.watch(`${section}.${index}`);
  const name = describe(form.getValues(), index) || LIST_SECTIONS[section].unnamed;
  const hasError = Boolean(form.formState.errors[section]?.[index]);
  const { Fields } = LIST_SECTIONS[section];

  const controls = (
    <div className="flex shrink-0 items-center">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Move ${name} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${name}`}
        onClick={() => onRemove(name)}
        className="hover:bg-bad-wash hover:text-bad"
      >
        <Trash2 />
      </Button>
    </div>
  );

  return (
    <li data-entry={id} className={cn('rounded-lg border bg-card', hasError && 'border-destructive')}>
      <div className="flex items-center gap-2 py-1.5 pr-2 pl-1.5">
        {compact ? (
          <p className="min-w-0 flex-1 truncate pl-2.5 text-sm font-medium text-muted-foreground">
            {name}
          </p>
        ) : (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 text-left outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown
              aria-hidden
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform',
                !isOpen && '-rotate-90',
              )}
            />
            <span className="truncate font-medium">{name}</span>
            {hasError && (
              <span className="ml-auto text-sm whitespace-nowrap text-destructive">Needs a fix</span>
            )}
          </button>
        )}
        {controls}
      </div>
      {isOpen && (
        <div className="grid items-start gap-4 border-t px-4 pt-4 pb-5 sm:grid-cols-2">
          <Fields index={index} />
        </div>
      )}
    </li>
  );
}
