import type { CvSummary } from '@europass/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Archive, ArchiveRestore, Download, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import { FilterBar, SearchFilter, SelectFilter } from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CvStatusTag, TemplateName } from '@/features/cvs/cv-tags';
import { NewCvDialog } from '@/features/cvs/new-cv-dialog';
import { myCvsQuery } from '@/features/cvs/queries';
import { RemoveCvDialog } from '@/features/cvs/remove-cv-dialog';
import { useListDownload } from '@/features/cvs/use-list-download';
import { myCvsSearch } from '@/schemas/search';
import { cvsService } from '@/services/cvs.service';
import { formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/_user/cvs/')({
  validateSearch: myCvsSearch,
  component: MyCvsPage,
});

function MyCvsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const isArchive = search.view === 'archived';
  const cvs = useQuery(
    myCvsQuery({
      page: search.page,
      search: search.search,
      archived: isArchive ? 'true' : 'false',
    }),
  );
  const [isCreating, setIsCreating] = useState(false);
  const [removing, setRemoving] = useState<CvSummary | null>(null);
  const download = useListDownload();
  const restore = useMutation({
    mutationFn: cvsService.restore,
    onSuccess: ({ title }) => toast.success(`“${title}” is back in your list`),
    onError: (error) => toast.error(error.message),
  });
  const newCvButton = (
    <Button onClick={() => setIsCreating(true)}>
      <Plus aria-hidden /> New CV
    </Button>
  );

  const columns: Column<CvSummary>[] = [
    {
      header: 'CV',
      cell: (cv) => (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {cv.archivedAt ? (
              <span className="font-medium">{cv.title}</span>
            ) : (
              <TextLink to="/cvs/$cvId" params={{ cvId: cv.id }}>
                {cv.title}
              </TextLink>
            )}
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
      header: 'Last edited',
      className: 'hidden whitespace-nowrap sm:table-cell',
      cell: ({ updatedAt }) => formatDateTime(updatedAt),
    },
    {
      header: 'Actions',
      className: 'w-px whitespace-nowrap',
      cell: (cv) =>
        cv.archivedAt ? (
          <Button
            variant="outline"
            size="sm"
            aria-label={`Restore ${cv.title}`}
            disabled={restore.isPending}
            onClick={() => restore.mutate(cv.id)}
          >
            <ArchiveRestore aria-hidden /> Restore
          </Button>
        ) : (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="outline"
              size="sm"
              aria-label={`Download ${cv.title}`}
              disabled={download.isPending}
              onClick={() => download.start(cv)}
            >
              <Download aria-hidden /> <span className="max-sm:sr-only">Download</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`More for ${cv.title}`}>
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to="/cvs/$cvId" params={{ cvId: cv.id }}>
                    <Pencil aria-hidden /> Edit
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setRemoving(cv)}>
                  {cv.firstDownloadedAt ? <Archive aria-hidden /> : <Trash2 aria-hidden />}
                  {cv.firstDownloadedAt ? 'Archive' : 'Delete'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="My CVs" actions={newCvButton} />
      <Panel flush>
        <FilterBar>
          <SearchFilter
            label="Title or name"
            value={search.search}
            onChange={(value) =>
              void navigate({
                search: (previous) => ({ ...previous, page: undefined, search: value }),
                replace: true,
              })
            }
          />
          <SelectFilter
            label="Show"
            value={isArchive ? 'archived' : 'current'}
            options={[
              { value: 'current', label: 'Current CVs' },
              { value: 'archived', label: 'Archive' },
            ]}
            onChange={(value) =>
              void navigate({ search: { view: value === 'archived' ? 'archived' : undefined } })
            }
          />
        </FilterBar>
        <DataTable
          label="My CVs"
          query={cvs}
          columns={columns}
          rowKey={({ id }) => id}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          empty={
            search.search ? (
              <EmptyState title="No CV matches">Try another word.</EmptyState>
            ) : isArchive ? (
              <EmptyState title="The archive is empty">
                A CV you have downloaded goes here when you remove it from your list.
              </EmptyState>
            ) : (
              <EmptyState title="You have no CVs yet" action={newCvButton}>
                Writing one is free. You are charged once, when you first download it.
              </EmptyState>
            )
          }
        />
      </Panel>
      <NewCvDialog open={isCreating} onOpenChange={setIsCreating} />
      <RemoveCvDialog cv={removing} onClose={() => setRemoving(null)} />
      {download.dialog}
    </>
  );
}
