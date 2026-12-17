import { type CvSummary, type DownloadResult, formatMoney } from '@europass/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { FormError } from '@/components/forms/form-error';
import { ConfirmDialog } from '@/components/layout/confirm-dialog';
import { pricingQuery } from '@/features/billing/queries';
import { ERROR_TOAST } from '@/lib/toasts';
import { type CvIssue, downloadCv, type DownloadSource } from './download-cv';

type DownloadTarget = Pick<CvSummary, 'id' | 'title' | 'firstDownloadedAt'>;

interface CvDownloadOptions {
  /** What is missing from the CV as it is now. */
  check: (cv: DownloadTarget) => Promise<CvIssue[]>;
  onIncomplete: (cv: DownloadTarget, issues: CvIssue[]) => void;
  /** Supplies the saved version and keeps it from changing until the download is done. */
  withSource: (
    cv: DownloadTarget,
    run: (source: DownloadSource) => Promise<DownloadResult>,
  ) => Promise<DownloadResult>;
  onDownloaded?: (result: DownloadResult) => void;
}

/** Asks before the download that costs money and goes straight ahead with the free ones. */
export function useCvDownload({ check, onIncomplete, withSource, onDownloaded }: CvDownloadOptions) {
  const [confirming, setConfirming] = useState<DownloadTarget | null>(null);
  const pricing = useQuery({ ...pricingQuery(), enabled: confirming !== null });

  const download = useMutation({
    mutationFn: (cv: DownloadTarget) => withSource(cv, (source) => downloadCv(source)),
    onSuccess: (result) => {
      setConfirming(null);
      toast.success(
        result.charged && result.chargeAmountMinor
          ? `CV downloaded. ${formatMoney(result.chargeAmountMinor)} was added to your bill.`
          : 'CV downloaded',
      );
      onDownloaded?.(result);
    },
  });

  const start = useMutation({
    mutationFn: async (cv: DownloadTarget) => ({ cv, issues: await check(cv) }),
    onSuccess: ({ cv, issues }) => {
      if (issues.length > 0) onIncomplete(cv, issues);
      else if (cv.firstDownloadedAt) {
        download.mutate(cv, { onError: (error) => toast.error(error.message, ERROR_TOAST) });
      } else {
        download.reset();
        setConfirming(cv);
      }
    },
    onError: (error) => toast.error(error.message, ERROR_TOAST),
  });

  const price = pricing.data?.amountMinor;
  const dialog = (
    <ConfirmDialog
      open={confirming !== null}
      onOpenChange={(open) => !open && setConfirming(null)}
      title={`Download “${confirming?.title ?? ''}”?`}
      confirmLabel={
        download.isPending
          ? 'Creating PDF'
          : price
            ? `Download for ${formatMoney(price)}`
            : 'Download'
      }
      isPending={download.isPending || (pricing.isPending && pricing.fetchStatus !== 'idle')}
      error={download.error}
      onConfirm={() => confirming && download.mutate(confirming)}
    >
      <p>
        {price === 0
          ? 'This download is free.'
          : price
            ? `This is the first download of this CV, so ${formatMoney(price)} is added to your bill.`
            : 'Looking up the price.'}
      </p>
      <p>After this you can edit it and download it again as often as you like, at no charge.</p>
      {!download.error && <FormError error={pricing.error} />}
    </ConfirmDialog>
  );

  return {
    start: (cv: DownloadTarget) => start.mutate(cv),
    isPending: start.isPending || download.isPending,
    dialog,
  };
}
