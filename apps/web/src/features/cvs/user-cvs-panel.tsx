import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { DataTable, EmptyState } from '@/components/layout/data-table';
import { FilterBar, SelectFilter } from '@/components/layout/filters';
import { Panel } from '@/components/layout/panel';
import { adminCvColumns } from './admin-cv-columns';
import { userCvsQuery } from './queries';

/** One user's CVs on their admin page. */
export function UserCvsPanel({ userId }: { userId: string }) {
  const [view, setView] = useState({ page: 1, archived: false });
  const cvs = useQuery(
    userCvsQuery(userId, {
      page: view.page,
      pageSize: 10,
      archived: view.archived ? 'true' : 'false',
    }),
  );
  return (
    <Panel heading="CVs" flush>
      <FilterBar>
        <SelectFilter
          label="Show"
          value={view.archived ? 'archived' : 'current'}
          options={[
            { value: 'current', label: 'Current CVs' },
            { value: 'archived', label: 'Archived CVs' },
          ]}
          onChange={(value) => setView({ page: 1, archived: value === 'archived' })}
        />
      </FilterBar>
      <DataTable
        label="CVs"
        query={cvs}
        columns={adminCvColumns}
        rowKey={({ id }) => id}
        onPageChange={(page) => setView((previous) => ({ ...previous, page }))}
        empty={<EmptyState title={view.archived ? 'No archived CVs' : 'No CVs yet'} />}
      />
    </Panel>
  );
}
