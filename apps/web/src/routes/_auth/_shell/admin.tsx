import { createFileRoute, Outlet } from '@tanstack/react-router';
import { requireRole } from '@/features/auth/guards';

export const Route = createFileRoute('/_auth/_shell/admin')({
  beforeLoad: ({ context }) => requireRole(context.user, 'ADMIN'),
  component: Outlet,
});
