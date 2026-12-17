import { zodResolver } from '@hookform/resolvers/zod';
import { type CvData, cvDataCompleteSchema, type CvDetail, type CvTemplate } from '@europass/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useBlocker } from '@tanstack/react-router';
import { ArrowLeft, Download } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { findIssues } from '@/features/cvs/download/download-cv';
import { useCvDownload } from '@/features/cvs/download/use-cv-download';
import { photoQuery } from '@/features/cvs/queries';
import { useMediaQuery } from '@/hooks/use-media-query';
import { errorMessage } from '@/lib/api-error';
import { ERROR_TOAST } from '@/lib/toasts';
import { cvsService } from '@/services/cvs.service';
import { ConflictDialog } from './conflict-dialog';
import { EditorProvider, type EditorSection } from './editor-context';
import { LivePreview } from './live-preview';
import { SaveQueue } from './save-queue';
import { SaveStatus } from './save-status';
import { SectionForm } from './section-form';
import { SectionNav, SectionSelect } from './section-nav';
import { TitleInput } from './title-input';

interface CvEditorProps {
  cv: CvDetail;
  templates: CvTemplate[];
  section: EditorSection;
  onSectionChange: (section: EditorSection) => void;
  /** Starts over with what is on the server. */
  onReload: () => Promise<void>;
}

export function CvEditor({ cv, templates, section, onSectionChange, onReload }: CvEditorProps) {
  const queryClient = useQueryClient();
  const [queue] = useState(
    () =>
      new SaveQueue({
        revision: cv.revision,
        save: (input) => cvsService.update(cv.id, input),
        // The lists show titles, names and dates that have now changed.
        onSaved: () => void queryClient.invalidateQueries({ queryKey: ['cvs', 'mine'] }),
      }),
  );
  const form = useForm<CvData>({
    defaultValues: cv.data,
    resolver: zodResolver(cvDataCompleteSchema),
    mode: 'onTouched',
  });
  const [title, setTitle] = useState(cv.title);
  const [template, setTemplate] = useState(cv.template);
  const [photoVersion, setPhotoVersion] = useState(cv.photoVersion);
  const [firstDownloadedAt, setFirstDownloadedAt] = useState(cv.firstDownloadedAt);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const isWide = useMediaQuery('(min-width: 1024px)');
  useDocumentTitle(title);

  useAutosave(form, queue, cv.data);
  useSaveBeforeLeaving(queue);

  const select = (next: EditorSection) => {
    setRevealed(null);
    setView('edit');
    onSectionChange(next);
  };

  // The field only exists once its section and entry are on screen.
  useEffect(() => {
    if (!revealed) return;
    const timer = setTimeout(() => form.setFocus(revealed as Parameters<typeof form.setFocus>[0]), 60);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the field may be in a section still to open
  }, [revealed, section, form]);

  const download = useCvDownload({
    check: async () => {
      await form.trigger();
      return findIssues(form.getValues());
    },
    onIncomplete: (_cv, issues) => {
      const [first] = issues;
      if (!first) return;
      toast.error(
        issues.length === 1
          ? `${first.message}. Fix this before you download.`
          : `${issues.length} things need fixing before you download. The first: ${first.message}.`,
        ERROR_TOAST,
      );
      select(first.path.split('.')[0] as EditorSection);
      setRevealed(first.path);
    },
    withSource: (_cv, run) => {
      // The snapshot is taken after the last save and the queue stays closed until the download is
      // recorded, so the PDF, the saved CV and the bill always describe the same version.
      return queue.exclusive(async (revision) => {
        const photo = photoVersion
          ? await queryClient.ensureQueryData(photoQuery(cv.id, photoVersion))
          : null;
        return run({ id: cv.id, revision, data: lastSaved(form), template, photo });
      });
    },
    onDownloaded: (result) => setFirstDownloadedAt(result.firstDownloadedAt),
  });

  const context = useMemo(
    () => ({ cvId: cv.id, queue, photoVersion, setPhotoVersion, revealed }),
    [cv.id, queue, photoVersion, revealed],
  );
  // A template that was switched off stays available to the CVs that already use it.
  const choices = templates.filter((item) => item.isActive || item.id === cv.template.id);

  const preview = (
    <LivePreview template={template} isPaid={firstDownloadedAt !== null} />
  );

  return (
    <FormProvider {...form}>
      <EditorProvider value={context}>
        <div className="flex min-h-dvh flex-col lg:h-dvh">
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-3 py-2 sm:px-4">
            <Button asChild variant="ghost" size="icon" aria-label="Back to my CVs">
              <Link to="/cvs">
                <ArrowLeft />
              </Link>
            </Button>
            <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
              <TitleInput
                title={title}
                onChange={(next) => {
                  setTitle(next);
                  queue.push({ title: next });
                }}
              />
              <SaveStatus className="hidden sm:flex" />
            </div>
            <div className="flex items-center gap-2 max-sm:w-full">
              <Select
                value={template.id}
                onValueChange={(id) => {
                  const next = choices.find((item) => item.id === id);
                  if (!next) return;
                  setTemplate(next);
                  queue.push({ templateId: next.id });
                }}
              >
                <SelectTrigger aria-label="Template" className="min-w-0 max-sm:flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {choices.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={download.isPending}
                onClick={() => download.start({ id: cv.id, title, firstDownloadedAt })}
              >
                <Download aria-hidden /> {download.isPending ? 'Working' : 'Download PDF'}
              </Button>
            </div>
            <SaveStatus className="w-full px-2 sm:hidden" />
          </header>

          {isWide ? (
            <div className="grid min-h-0 flex-1 grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_minmax(0,1.1fr)]">
              <aside className="overflow-y-auto border-r">
                <SectionNav active={section} onSelect={select} />
              </aside>
              <main key={section} className="overflow-y-auto">
                <SectionForm section={section} onSelect={select} />
              </main>
              <aside aria-label="Preview" className="overflow-y-auto border-l bg-[#e4e8ef] p-6">
                {preview}
              </aside>
            </div>
          ) : (
            <main className="flex-1">
              <div className="flex items-center gap-2 px-4 pt-4 sm:px-6">
                <Tabs value={view} onValueChange={(next) => setView(next as typeof view)}>
                  <TabsList aria-label="View">
                    <TabsTrigger value="edit">Edit</TabsTrigger>
                    <TabsTrigger value="preview">Preview</TabsTrigger>
                  </TabsList>
                </Tabs>
                {view === 'edit' && <SectionSelect active={section} onSelect={select} />}
              </div>
              {view === 'edit' ? (
                <SectionForm section={section} onSelect={select} />
              ) : (
                <div className="p-4 sm:p-6">{preview}</div>
              )}
            </main>
          )}
        </div>
        {download.dialog}
        <ConflictDialog onReload={onReload} />
      </EditorProvider>
    </FormProvider>
  );
}

type CvForm = ReturnType<typeof useForm<CvData>>;

/** A copy, because the form keeps changing its own object as the person types. */
const lastSaved = (form: CvForm): CvData => structuredClone(form.getValues());

function useAutosave(form: CvForm, queue: SaveQueue, initial: CvData): void {
  useEffect(() => {
    let previous = JSON.stringify(initial);
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        // Opening a field or a section also reports here. Only real changes are worth a save.
        const next = JSON.stringify(values);
        if (next === previous) return;
        previous = next;
        queue.push({ data: JSON.parse(next) as CvData });
      },
    });
  }, [form, queue, initial]);
}

function useSaveBeforeLeaving(queue: SaveQueue): void {
  useBlocker({
    shouldBlockFn: async () => {
      if (!queue.hasUnsavedChanges) return false;
      try {
        await queue.flush();
        return false;
      } catch (error) {
        return !window.confirm(
          `Your latest changes are not saved: ${errorMessage(error)}\n\nLeave anyway and lose them?`,
        );
      }
    },
    enableBeforeUnload: () => queue.hasUnsavedChanges,
  });
  useEffect(() => {
    // Phones may close a background tab without any further warning.
    const saveNow = () => {
      if (document.visibilityState === 'hidden' && queue.hasUnsavedChanges) {
        void queue.flush().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', saveNow);
    return () => document.removeEventListener('visibilitychange', saveNow);
  }, [queue]);
}
