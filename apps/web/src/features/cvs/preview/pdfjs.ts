// The "legacy" build also runs on phones and browsers that are a few years old.
import { getDocument, PDFWorker } from 'pdfjs-dist/legacy/build/pdf.mjs';
// Vite turns this into the file's address.
// oxlint-disable-next-line import/default
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

let worker: PDFWorker | null = null;

/**
 * One worker for as long as the page is open, so the preview keeps working without a connection.
 * Left to itself, pdf.js downloads its worker again for every document, and after one failure it
 * does not recover until the page is reloaded. Hence also the check that the file can be reached.
 */
async function getWorker(): Promise<PDFWorker> {
  if (worker) return worker;
  const { ok } = await fetch(workerUrl);
  if (!ok) throw new Error('The preview could not be loaded');
  worker ??= PDFWorker.create({ port: new Worker(workerUrl, { type: 'module' }) });
  return worker;
}

export async function openPdf(pdf: Blob) {
  const data = new Uint8Array(await pdf.arrayBuffer());
  return getDocument({ data, worker: await getWorker() }).promise;
}
