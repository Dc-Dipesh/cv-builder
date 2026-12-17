import { type AdminCvGroup, CV_STATUSES } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { cn } from 'cn';
import { EmptyState, LoadError, Pagination } from '@/components/layout/data-table';
import { FilterBar, SearchFilter, SelectFilter } from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table';
import { adminCvColumns } from '@/features/cvs/admin-cv-columns';
import { groupedCvsQuery } from '@/features/cvs/queries';
import { UserTags } from '@/features/users/user-tags';
import { adminCvsSearch } from '@/schemas/search';

export const Route = createFileRoute('/_auth/_shell/admin/cvs/')({
  validateSearch: adminCvsSearch,
  component: AllCvsPage,
});

const STATUS_LABELS = { DRAFT: 'Draft', DOWNLOADED: 'Downloaded' } as const;

function AllCvsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data, error, refetch } = useQuery(groupedCvsQuery({ ...search, pageSize: 10 }));
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, page: undefined, ...next }), replace: true });

  return (
    <>
      <PageHeader title="All CVs" description="Every CV, grouped by the user it belongs to." />
      <div className="space-y-4">
        <Panel flush>
          <FilterBar>
            <SearchFilter
              label="User, title or candidate"
              value={search.search}
              onChange={(value) => filter({ search: value })}
            />
            <SelectFilter
              label="Status"
              anyLabel="All statuses"
              value={search.status}
              options={CV_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }))}
              onChange={(status) => filter({ status })}
            />
          </FilterBar>
          {error && !data && <LoadError message={error.message} onRetry={() => void refetch()} />}
          {data?.total === 0 && (
            <div className="px-5 pb-6">
              <EmptyState title="No CVs to show">
                {search.search || search.status
                  ? 'Try another search or clear the filter.'
                  : 'CVs appear here as soon as a user starts one.'}
              </EmptyState>
            </div>
          )}
        </Panel>
        {!data && !error && <Skeleton className="h-64 w-full rounded-lg" />}
        {data?.items.map((group) => (
          <CvGroup key={group.user.id} group={group} />
        ))}
        {data && data.total > data.pageSize && (
          <Panel flush>
            <Pagination
              {...data}
              onPageChange={(page) =>
                void navigate({ search: (previous) => ({ ...previous, page }) })
              }
            />
          </Panel>
        )}
      </div>
    </>
  );
}

/** Each user has a table of their own, so fixed widths are what keeps the columns in line. */
const COLUMN_WIDTHS: Record<string, string> = {
  Template: 'w-[24%]',
  'First download': 'w-[16%]',
  'Last edited': 'w-44',
};

function CvGroup({ group: { user, cvs, totalCvs } }: { group: AdminCvGroup }) {
  return (
    <section
      aria-label={`CVs of ${user.fullName}`}
      className="overflow-hidden rounded-lg border bg-card"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-base">
            <TextLink to="/admin/users/$userId" params={{ userId: user.id }}>
              {user.fullName}
            </TextLink>
            <UserTags isActive={user.isActive} />
          </h2>
          <p className="text-sm break-all text-muted-foreground">{user.email}</p>
        </div>
        <p className="text-sm text-muted-foreground">
          {totalCvs} {totalCvs === 1 ? 'CV' : 'CVs'}
          {totalCvs > cvs.length && `, latest ${cvs.length} shown`}
        </p>
      </header>
      <Table aria-label={`CVs of ${user.fullName}`} className="table-fixed">
        <TableBody>
          {cvs.map((cv) => (
            <TableRow key={cv.id}>
              {adminCvColumns
                .filter(({ header }) => header !== 'Downloads')
                .map((column) => (
                  <TableCell
                    key={column.header}
                    className={cn(
                      'px-3 py-3 whitespace-normal first:pl-5 last:pr-5 last:text-right',
                      COLUMN_WIDTHS[column.header],
                      column.className,
                    )}
                  >
                    {column.header === 'CV' ? (
                      column.cell(cv)
                    ) : (
                      <>
                        <span className="block text-xs text-muted-foreground">{column.header}</span>
                        {column.cell(cv)}
                      </>
                    )}
                  </TableCell>
                ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
