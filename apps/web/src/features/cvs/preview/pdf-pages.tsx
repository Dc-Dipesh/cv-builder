import { useEffect, useRef, useState } from 'react';

interface PdfPagesProps {
  pdf: Blob;
  width: number;
  label: string;
}

/**
 * Draws a PDF page by page. Showing the real file means the preview cannot differ from the
 * download. Finished pages replace the old ones all at once, so nothing flickers while typing.
 */
export function PdfPages({ pdf, width, label }: PdfPagesProps) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    void (async () => {
      try {
        const { openPdf } = await import('./pdfjs');
        const document = await openPdf(pdf);
        const pages: HTMLCanvasElement[] = [];
        try {
          // oxlint-disable-next-line no-unmodified-loop-condition -- the clean-up below changes it
          for (let number = 1; number <= document.numPages && isCurrent; number += 1) {
            const page = await document.getPage(number);
            const density = Math.min(window.devicePixelRatio || 1, 2);
            const viewport = page.getViewport({
              scale: (width * density) / page.getViewport({ scale: 1 }).width,
            });
            const canvas = window.document.createElement('canvas');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            canvas.className = 'block h-auto w-full bg-white shadow-page';
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', `${label}, page ${number} of ${document.numPages}`);
            await page.render({ canvas, viewport }).promise;
            pages.push(canvas);
          }
        } finally {
          await document.loadingTask.destroy();
        }
        if (!isCurrent) return;
        container.current?.replaceChildren(...pages);
        setError(false);
      } catch (cause) {
        if (!isCurrent) return;
        console.error('The preview could not be drawn', cause);
        setError(true);
      }
    })();
    return () => {
      isCurrent = false;
    };
  }, [pdf, width, label]);

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          The preview could not be drawn in this browser. Downloading still works.
        </p>
      )}
      <div ref={container} className="space-y-5" />
    </>
  );
}
