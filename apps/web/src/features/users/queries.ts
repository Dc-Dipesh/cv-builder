import type { ListUsersQuery } from '@europass/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { usersService } from '@/services/users.service';

export const usersQuery = (params: Partial<ListUsersQuery>) =>
  queryOptions({
    queryKey: ['users', 'list', params],
    queryFn: () => usersService.list(params),
    placeholderData: keepPreviousData,
  });

export const userQuery = (id: string) =>
  queryOptions({ queryKey: ['users', 'detail', id], queryFn: () => usersService.get(id) });
