import type { CvSummary } from '@europass/shared';
import type { Column } from '@/components/layout/data-table';
import { TextLink } from '@/components/layout/text-link';
import { formatDate, formatDateTime } from '@/utils/dates';
import { CvStatusTag, TemplateName } from './cv-tags';

export const adminCvColumns: Column<CvSummary>[] = [
  {
    header: 'CV',
    cell: (cv) => (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <TextLink to="/admin/cvs/$cvId" params={{ cvId: cv.id }}>
            {cv.title}
          </TextLink>
          <CvStatusTag cv={cv} />
        </div>
        {cv.candidateName && (
          <p className="text-sm text-muted-foreground">For {cv.candidateName}</p>
        )}
      </>
    ),
  },
  {
    header: 'Template',
    className: 'hidden md:table-cell',
    cell: ({ template }) => <TemplateName template={template} />,
  },
  {
    header: 'First download',
    className: 'hidden lg:table-cell',
    cell: ({ firstDownloadedAt }) =>
      firstDownloadedAt ? (
        formatDate(firstDownloadedAt)
      ) : (
        <span className="text-muted-foreground">Not yet</span>
      ),
  },
  {
    header: 'Downloads',
    numeric: true,
    className: 'hidden sm:table-cell',
    cell: ({ downloadCount }) => downloadCount,
  },
  {
    header: 'Last edited',
    className: 'whitespace-nowrap',
    cell: ({ updatedAt }) => formatDateTime(updatedAt),
  },
];
