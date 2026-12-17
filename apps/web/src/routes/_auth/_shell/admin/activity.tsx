import { AUDIT_ACTION_LABELS, AUDIT_ACTIONS } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { DataTable, EmptyState } from '@/components/layout/data-table';
import {
  DateRangeFilter,
  FilterBar,
  SearchFilter,
  SelectFilter,
} from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { activityColumns } from '@/features/reports/activity-columns';
import { auditLogsQuery } from '@/features/reports/queries';
import { activitySearch } from '@/schemas/search';

export const Route = createFileRoute('/_auth/_shell/admin/activity')({
  validateSearch: activitySearch,
  component: ActivityPage,
});

function ActivityPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const logs = useQuery(auditLogsQuery({ ...search, pageSize: 30 }));
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, page: undefined, ...next }), replace: true });

  return (
    <>
      <PageHeader title="Activity log" description="A permanent record. Entries cannot be changed." />
      <Panel flush>
        <FilterBar>
          <SearchFilter
            label="Person or details"
            value={search.search}
            onChange={(value) => filter({ search: value })}
          />
          <SelectFilter
            label="Action"
            anyLabel="All actions"
            value={search.action}
            options={AUDIT_ACTIONS.map((value) => ({ value, label: AUDIT_ACTION_LABELS[value] }))}
            onChange={(action) => filter({ action })}
          />
          <DateRangeFilter from={search.from} to={search.to} onChange={filter} />
        </FilterBar>
        <DataTable
          label="Activity"
          query={logs}
          columns={activityColumns}
          rowKey={({ id }) => id}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          empty={<EmptyState title="Nothing matches">Clear a filter to see more.</EmptyState>}
        />
      </Panel>
    </>
  );
}
