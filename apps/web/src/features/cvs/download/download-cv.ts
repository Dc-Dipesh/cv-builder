import {
  candidateName,
  type CvData,
  cvDataCompleteSchema,
  type CvSummary,
  type DownloadCvInput,
  type DownloadResult,
} from '@europass/shared';
import { cvsService } from '@/services/cvs.service';
import { saveFile, toFileName } from '@/utils/save-file';
import type { CvDocumentProps } from '../pdf/document';

/** Exactly what is on the server: the PDF and the recorded download must be the same version. */
export interface DownloadSource {
  id: string;
  revision: number;
  data: CvData;
  template: Pick<CvSummary['template'], 'key' | 'accentColor'>;
  photo: string | null;
}

export interface DownloadSteps {
  render: (props: CvDocumentProps) => Promise<Blob>;
  record: (id: string, input: DownloadCvInput) => Promise<DownloadResult>;
  save: (blob: Blob, filename: string) => void;
}

const browserSteps: DownloadSteps = {
  // Loaded on demand, because the PDF engine is by far the largest part of the app.
  render: async (props) => (await import('../pdf/render')).renderCvPdf(props),
  record: cvsService.recordDownload,
  save: saveFile,
};

/**
 * The order is what makes billing fair:
 * 1. create the PDF: if that fails, the server never hears about it and nothing is charged;
 * 2. have the server record the download, which charges for the first one;
 * 3. hand over the file: only when the server has said yes.
 *
 * If the connection drops between 2 and 3, the next attempt is free, because the CV is already paid
 * for or on the bill.
 */
export async function downloadCv(
  source: DownloadSource,
  steps: DownloadSteps = browserSteps,
): Promise<DownloadResult> {
  const { id, revision, data, template, photo } = source;
  let blob: Blob;
  try {
    blob = await steps.render({
      data,
      templateKey: template.key,
      accentColor: template.accentColor,
      photo,
      watermark: false,
    });
  } catch (cause) {
    console.error('PDF generation failed', cause);
    throw new Error('The PDF could not be created, so nothing was charged. Please try again.', {
      cause,
    });
  }
  const result = await steps.record(id, { revision, fileSizeBytes: blob.size });
  steps.save(blob, `${toFileName('CV', candidateName(data))}.pdf`);
  return result;
}

export interface CvIssue {
  /** Such as "workExperience.0.jobTitle". */
  path: string;
  message: string;
}

/** What still has to be filled in or corrected before a CV can be downloaded. */
export function findIssues(data: CvData): CvIssue[] {
  const result = cvDataCompleteSchema.safeParse(data);
  return result.success
    ? []
    : result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
}
