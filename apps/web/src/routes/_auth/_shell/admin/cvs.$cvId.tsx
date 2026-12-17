import type { CvDownload } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Tag } from '@/components/billing/money';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import { DetailList } from '@/components/layout/detail-list';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { CvStatusTag, TemplateName } from '@/features/cvs/cv-tags';
import { CvPreview } from '@/features/cvs/preview/cv-preview';
import { cvDownloadsQuery, cvQuery, photoQuery } from '@/features/cvs/queries';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/cvs/$cvId')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(cvQuery(params.cvId)),
  component: AdminCvPage,
});

const downloadColumns: Column<CvDownload>[] = [
  { header: 'Downloaded', cell: ({ createdAt }) => formatDateTime(createdAt) },
  { header: 'Name on the CV', cell: ({ candidateName }) => candidateName },
  { header: 'Template', className: 'hidden sm:table-cell', cell: ({ templateName }) => templateName },
  {
    header: 'Billing',
    cell: ({ charged }) =>
      charged ? (
        <Tag className="bg-owed-wash text-owed">Charged</Tag>
      ) : (
        <span className="text-muted-foreground">Free</span>
      ),
  },
];

function AdminCvPage() {
  const { cvId } = Route.useParams();
  const loaded = Route.useLoaderData();
  const cv = useQuery(cvQuery(cvId)).data ?? loaded;
  const photo = useQuery(photoQuery(cv.id, cv.photoVersion));
  const [page, setPage] = useState(1);
  const downloads = useQuery(cvDownloadsQuery(cv.id, { page, pageSize: 10 }));

  return (
    <>
      <PageHeader
        title={cv.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>
              By{' '}
              <TextLink to="/admin/users/$userId" params={{ userId: cv.owner.id }}>
                {cv.owner.fullName}
              </TextLink>
            </span>
            <CvStatusTag cv={cv} />
          </span>
        }
      />
      <div className="space-y-6">
        <Panel heading="About this CV">
          <DetailList
            items={[
              { label: 'Name on the CV', value: cv.candidateName || 'Not filled in' },
              { label: 'Template', value: <TemplateName template={cv.template} /> },
              { label: 'Created', value: formatDateTime(cv.createdAt) },
              { label: 'Last edited', value: formatDateTime(cv.updatedAt) },
              {
                label: 'First download',
                value: cv.firstDownloadedAt ? formatDateTime(cv.firstDownloadedAt) : 'Not yet',
              },
              ...(cv.archivedAt
                ? [{ label: 'Archived', value: formatDateTime(cv.archivedAt) }]
                : []),
            ]}
          />
        </Panel>
        <Panel heading="Downloads" flush>
          <DataTable
            label="Downloads"
            query={downloads}
            columns={downloadColumns}
            rowKey={({ id }) => id}
            onPageChange={setPage}
            empty={<EmptyState title="Not downloaded yet" />}
          />
        </Panel>
        <section aria-label="Preview">
          <h2 className="mb-3 text-base">Preview</h2>
          <CvPreview
            data={cv.data}
            templateKey={cv.template.key}
            accentColor={cv.template.accentColor}
            photo={(cv.photoVersion && photo.data) || null}
            watermark
          />
        </section>
      </div>
    </>
  );
}
