import { type CvData, orderedSections } from '@europass/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { TextareaField } from '@/components/forms/fields';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { type EditorSection, useCvForm } from './editor-context';
import { EntryList } from './entry-list';
import { PersonalSection } from './personal-section';
import { sectionLabel } from './section-nav';
import { moveSection, toggleHidden } from './section-order';

interface SectionFormProps {
  section: EditorSection;
  onSelect: (section: EditorSection) => void;
}

/** One section at a time, with its place and visibility on the CV above it. */
export function SectionForm({ section, onSelect }: SectionFormProps) {
  const form = useCvForm();
  const layout = useWatch({ control: form.control, name: 'layout' });
  const order: EditorSection[] = ['personal', ...orderedSections(form.getValues())];
  const position = order.indexOf(section);
  const previous = order[position - 1];
  const next = order[position + 1];

  return (
    <section aria-labelledby="section-title" className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="section-title" className="text-xl">
          {sectionLabel(section)}
        </h2>
        {section !== 'personal' && (
          <div className="flex items-center gap-1">
            <Label className="mr-2 font-normal text-muted-foreground">
              Show on CV
              <Switch
                checked={!layout.hidden.includes(section)}
                onCheckedChange={() =>
                  form.setValue('layout.hidden', toggleHidden(form.getValues(), section), {
                    shouldDirty: true,
                  })
                }
              />
            </Label>
            {([-1, 1] as const).map((step) => (
              <Button
                key={step}
                type="button"
                variant="ghost"
                size="icon-sm"
                title={step === -1 ? 'Move this section up' : 'Move this section down'}
                aria-label={step === -1 ? 'Move this section up' : 'Move this section down'}
                disabled={step === -1 ? position <= 1 : position === order.length - 1}
                onClick={() =>
                  form.setValue('layout.order', moveSection(form.getValues(), section, step), {
                    shouldDirty: true,
                  })
                }
              >
                {step === -1 ? <ArrowUp /> : <ArrowDown />}
              </Button>
            ))}
          </div>
        )}
      </header>

      {section === 'personal' ? (
        <PersonalSection />
      ) : section === 'summary' ? (
        <TextareaField<CvData>
          name="summary"
          label="Who you are and what you offer"
          hint="Three or four sentences are plenty."
          rows={8}
          maxLength={3000}
        />
      ) : (
        <EntryList key={section} section={section} />
      )}

      <footer className="mt-8 flex justify-between gap-3 border-t pt-5">
        {previous ? (
          <Button type="button" variant="ghost" onClick={() => onSelect(previous)}>
            Back
          </Button>
        ) : (
          <span />
        )}
        {next && (
          <Button type="button" variant="outline" onClick={() => onSelect(next)}>
            Next: {sectionLabel(next)}
          </Button>
        )}
      </footer>
    </section>
  );
}
