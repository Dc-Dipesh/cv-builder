import { createFileRoute, Outlet } from '@tanstack/react-router';
import { requireRole } from '@/features/auth/guards';

export const Route = createFileRoute('/_auth/_shell/_user')({
  beforeLoad: ({ context }) => requireRole(context.user, 'USER'),
  component: Outlet,
});
