import { z } from 'zod';
import { emailSchema, passwordSchema } from './auth.js';
import { isoDateTimeSchema, paginationQuerySchema, searchSchema } from './common.js';
import { ROLE_NAMES } from './constants.js';

const fullNameSchema = z.string().trim().min(2, 'Enter the full name').max(120);
const phoneSchema = z
  .string()
  .trim()
  .max(32)
  .regex(/^[+()\d\s-]*$/, 'Use digits, spaces, +, - and brackets only');

export const createUserSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema.optional(),
  role: z.enum(ROLE_NAMES),
  password: passwordSchema,
  mustChangePassword: z.boolean(),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    role: z.enum(ROLE_NAMES),
  })
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Nothing to update',
  });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const updateUserStatusSchema = z.object({ isActive: z.boolean() });
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

export const resetPasswordSchema = z.object({
  password: passwordSchema,
  mustChangePassword: z.boolean(),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  role: z.enum(ROLE_NAMES).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  sort: z.enum(['newest', 'name', 'outstanding']).default('newest'),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  phone: z.string().nullable(),
  role: z.enum(ROLE_NAMES),
  isActive: z.boolean(),
  mustChangePassword: z.boolean(),
  lastLoginAt: isoDateTimeSchema.nullable(),
  createdAt: isoDateTimeSchema,
});
export type User = z.infer<typeof userSchema>;

export const userListItemSchema = userSchema.extend({
  cvCount: z.number().int(),
  downloadedCvCount: z.number().int(),
  outstandingMinor: z.number().int(),
});
export type UserListItem = z.infer<typeof userListItemSchema>;
