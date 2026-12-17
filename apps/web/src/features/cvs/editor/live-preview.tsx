import type { CvData, CvSummary } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { useWatch } from 'react-hook-form';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { photoQuery } from '@/features/cvs/queries';
import { CvPreview } from '@/features/cvs/preview/cv-preview';
import { useCvForm, useEditor } from './editor-context';

interface LivePreviewProps {
  template: CvSummary['template'];
  isPaid: boolean;
}

export function LivePreview({ template, isPaid }: LivePreviewProps) {
  const { control } = useCvForm();
  const { cvId, photoVersion } = useEditor();
  const data = useDebouncedValue(useWatch({ control }) as CvData, 700);
  const photo = useQuery(photoQuery(cvId, photoVersion));
  return (
    <CvPreview
      data={data}
      templateKey={template.key}
      accentColor={template.accentColor}
      photo={(photoVersion && photo.data) || null}
      watermark={!isPaid}
    />
  );
}
