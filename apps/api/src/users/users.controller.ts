import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  type CreateUserInput,
  createUserSchema,
  type ListUsersQuery,
  listUsersQuerySchema,
  type ResetPasswordInput,
  resetPasswordSchema,
  type UpdateUserInput,
  updateUserSchema,
  type UpdateUserStatusInput,
  updateUserStatusSchema,
  userListItemSchema,
  userSchema,
  uuidSchema,
} from '@europass/shared';
import { type AuthUser, ClientIp, CurrentUser } from '../auth/auth-user.js';
import { ApiAuthenticated, ApiPage, ApiResult } from '../common/api-docs.js';
import { Roles } from '../roles/roles.decorator.js';
import { UsersService } from './users.service.js';

@ApiTags('Users (admin)')
@ApiAuthenticated()
@Roles('ADMIN')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Create an account. This is the only way to get one.' })
  @ApiResult(userSchema, { status: 201, errors: [400, 409] })
  create(
    @CurrentUser() actor: AuthUser,
    @Body({ schema: createUserSchema }) body: CreateUserInput,
    @ClientIp() ip: string | null,
  ) {
    return this.users.create(actor, body, ip);
  }

  @Get()
  @ApiOperation({ summary: 'Search accounts' })
  @ApiPage(userListItemSchema)
  list(@Query({ schema: listUsersQuerySchema }) query: ListUsersQuery) {
    return this.users.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One account' })
  @ApiResult(userSchema, { errors: [404] })
  get(@Param('id', { schema: uuidSchema }) id: string) {
    return this.users.get(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit an account' })
  @ApiResult(userSchema, { errors: [400, 404, 409] })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUserInput,
    @ClientIp() ip: string | null,
  ) {
    return this.users.update(actor, id, body, ip);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate. Deactivating signs the person out everywhere.' })
  @ApiResult(userSchema, { errors: [400, 404, 409] })
  setStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: updateUserStatusSchema }) body: UpdateUserStatusInput,
    @ClientIp() ip: string | null,
  ) {
    return this.users.setStatus(actor, id, body.isActive, ip);
  }

  @Post(':id/reset-password')
  @HttpCode(204)
  @ApiOperation({ summary: 'Set a new password and sign the person out everywhere' })
  @ApiResponse({ status: 204, description: 'Password reset' })
  async resetPassword(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: uuidSchema }) id: string,
    @Body({ schema: resetPasswordSchema }) body: ResetPasswordInput,
    @ClientIp() ip: string | null,
  ): Promise<void> {
    await this.users.resetPassword(actor, id, body, ip);
  }
}
