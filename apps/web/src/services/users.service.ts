import type {
  CreateUserInput,
  ListUsersQuery,
  Paginated,
  ResetPasswordInput,
  UpdateUserInput,
  User,
  UserListItem,
} from '@europass/shared';
import { http } from '@/lib/api';

export const usersService = {
  async list(params: Partial<ListUsersQuery>): Promise<Paginated<UserListItem>> {
    return (await http.get('/users', { params })).data;
  },
  async get(id: string): Promise<User> {
    return (await http.get(`/users/${id}`)).data;
  },
  async create(input: CreateUserInput): Promise<User> {
    return (await http.post('/users', input)).data;
  },
  async update(id: string, input: UpdateUserInput): Promise<User> {
    return (await http.patch(`/users/${id}`, input)).data;
  },
  async setStatus(id: string, isActive: boolean): Promise<User> {
    return (await http.patch(`/users/${id}/status`, { isActive })).data;
  },
  async resetPassword(id: string, input: ResetPasswordInput): Promise<void> {
    await http.post(`/users/${id}/reset-password`, input);
  },
};
