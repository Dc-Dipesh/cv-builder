import { createFileRoute, Outlet } from '@tanstack/react-router';
import { requireSession } from '@/features/auth/guards';

/** Everything below this needs a signed-in user. */
export const Route = createFileRoute('/_auth')({
  beforeLoad: async ({ location }) => ({ user: await requireSession(location.href) }),
  component: Outlet,
});
