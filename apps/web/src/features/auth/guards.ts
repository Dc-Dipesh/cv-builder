import type { RoleName, SessionUser } from '@europass/shared';
import { redirect } from '@tanstack/react-router';
import { getSessionUser } from './session';

export const homeFor = (role: RoleName) => (role === 'ADMIN' ? '/admin' : '/dashboard');

/**
 * Route guards decide what to show. They are a convenience, not protection: the API checks every
 * request itself.
 */
export async function requireSession(href: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw redirect({ to: '/login', search: { redirect: href } });
  if (user.mustChangePassword) throw redirect({ to: '/new-password' });
  return user;
}

export function requireRole(user: SessionUser, role: RoleName): void {
  if (user.role !== role) throw redirect({ to: homeFor(user.role) });
}

/** Only paths inside this app, so a crafted link cannot send someone elsewhere after sign-in. */
export function safeRedirect(target: string | undefined): string | undefined {
  return target && /^\/(?![/\\])/.test(target) ? target : undefined;
}
