import type { UserListItem } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Owed } from '@/components/billing/money';
import { type Column, DataTable, EmptyState } from '@/components/layout/data-table';
import { FilterBar, SearchFilter, SelectFilter } from '@/components/layout/filters';
import { PageHeader } from '@/components/layout/page-header';
import { Panel } from '@/components/layout/panel';
import { TextLink } from '@/components/layout/text-link';
import { Button } from '@/components/ui/button';
import { CreateUserDialog } from '@/features/users/create-user-dialog';
import { ROLE_OPTIONS } from '@/features/users/profile-fields';
import { usersQuery } from '@/features/users/queries';
import { UserTags } from '@/features/users/user-tags';
import { usersSearch } from '@/schemas/search';
import { formatDate, formatDateTime } from '@/utils/dates';

export const Route = createFileRoute('/_auth/_shell/admin/users/')({
  validateSearch: usersSearch,
  component: UsersPage,
});

const columns: Column<UserListItem>[] = [
  {
    header: 'Name',
    cell: ({ id, fullName, email, role, isActive }) => (
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <TextLink to="/admin/users/$userId" params={{ userId: id }}>
            {fullName}
          </TextLink>
          <UserTags role={role} isActive={isActive} />
        </div>
        <p className="text-sm break-all text-muted-foreground">{email}</p>
      </div>
    ),
  },
  {
    header: 'CVs',
    numeric: true,
    className: 'hidden sm:table-cell',
    cell: ({ cvCount }) => cvCount,
  },
  {
    header: 'Downloaded',
    numeric: true,
    className: 'hidden md:table-cell',
    cell: ({ downloadedCvCount }) => downloadedCvCount,
  },
  {
    header: 'Last sign-in',
    className: 'hidden lg:table-cell',
    cell: ({ lastLoginAt }) =>
      lastLoginAt ? formatDateTime(lastLoginAt) : <span className="text-muted-foreground">Never</span>,
  },
  {
    header: 'Created',
    className: 'hidden lg:table-cell',
    cell: ({ createdAt }) => formatDate(createdAt),
  },
  {
    header: 'Owes',
    numeric: true,
    className: 'whitespace-nowrap',
    cell: ({ outstandingMinor }) => <Owed amountMinor={outstandingMinor} />,
  },
];

function UsersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const users = useQuery(usersQuery(search));
  const [isCreating, setIsCreating] = useState(false);
  const filter = (next: Partial<typeof search>) =>
    void navigate({ search: (previous) => ({ ...previous, page: undefined, ...next }), replace: true });
  const isFiltered = Boolean(search.search ?? search.role ?? search.status);

  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <Button onClick={() => setIsCreating(true)}>
            <UserPlus aria-hidden /> New user
          </Button>
        }
      />
      <Panel flush>
        <FilterBar>
          <SearchFilter
            label="Name, email or phone"
            value={search.search}
            onChange={(value) => filter({ search: value })}
          />
          <SelectFilter
            label="Role"
            anyLabel="All roles"
            value={search.role}
            options={ROLE_OPTIONS}
            onChange={(role) => filter({ role })}
          />
          <SelectFilter
            label="Status"
            anyLabel="Active and inactive"
            value={search.status}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
            onChange={(status) => filter({ status })}
          />
          <SelectFilter
            label="Sort by"
            value={search.sort ?? 'newest'}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'name', label: 'Name' },
              { value: 'outstanding', label: 'Owes most' },
            ]}
            onChange={(sort) => filter({ sort })}
          />
        </FilterBar>
        <DataTable
          label="Users"
          query={users}
          columns={columns}
          rowKey={({ id }) => id}
          onPageChange={(page) => void navigate({ search: (previous) => ({ ...previous, page }) })}
          empty={
            isFiltered ? (
              <EmptyState title="No user matches">Try another name or clear a filter.</EmptyState>
            ) : (
              <EmptyState title="No users yet" />
            )
          }
        />
      </Panel>
      <CreateUserDialog open={isCreating} onOpenChange={setIsCreating} />
    </>
  );
}
