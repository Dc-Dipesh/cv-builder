import { createFileRoute, redirect } from '@tanstack/react-router';
import { homeFor, requireSession } from '@/features/auth/guards';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await requireSession('/');
    throw redirect({ to: homeFor(user.role) });
  },
});
