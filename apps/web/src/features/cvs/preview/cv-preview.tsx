import { LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useElementWidth } from '@/hooks/use-element-width';
import type { CvDocumentProps } from '../pdf/document';
import { PdfPages } from './pdf-pages';

/**
 * Renders the CV again whenever it changes. Only the newest version counts: changes that arrive
 * while a render is running are combined into the next one.
 */
function usePdf(props: CvDocumentProps) {
  const [pdf, setPdf] = useState<Blob | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(props);
  const isRunning = useRef(false);
  const { data, templateKey, accentColor, photo, watermark } = props;

  useEffect(() => {
    latest.current = { data, templateKey, accentColor, photo, watermark };
    if (isRunning.current) return;
    isRunning.current = true;
    void (async () => {
      let rendered: CvDocumentProps | undefined;
      while (rendered !== latest.current) {
        rendered = latest.current;
        try {
          const { renderCvPdf } = await import('../pdf/render');
          setPdf(await renderCvPdf(rendered));
          setIsFailed(false);
        } catch (cause) {
          console.error('The preview could not be created', cause);
          setIsFailed(true);
        }
      }
      isRunning.current = false;
    })();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- "attempt" asks for a retry
  }, [data, templateKey, accentColor, photo, watermark, attempt]);

  return { pdf, isFailed, retry: () => setAttempt((count) => count + 1) };
}

export function CvPreview(props: CvDocumentProps) {
  const { pdf, isFailed, retry } = usePdf(props);
  const [ref, width] = useElementWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="mx-auto w-full max-w-[820px]">
      {isFailed && (
        <div role="alert" className="mb-4 flex items-center gap-3 text-sm">
          <p className="text-destructive">The preview could not be created.</p>
          <Button variant="outline" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {!pdf && !isFailed && (
        <div className="flex aspect-[210/297] w-full items-center justify-center bg-card shadow-page">
          <p role="status" className="flex items-center gap-2 text-muted-foreground">
            <LoaderCircle aria-hidden className="size-4 animate-spin" /> Creating the preview
          </p>
        </div>
      )}
      {pdf && width > 0 && <PdfPages pdf={pdf} width={width} label="CV preview" />}
    </div>
  );
}
