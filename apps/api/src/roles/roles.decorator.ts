import { SetMetadata } from '@nestjs/common';
import type { RoleName } from '@europass/shared';

export const ROLES_KEY = 'roles';

/** Limits a controller or route to the given roles. Enforced by RolesGuard. */
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);
