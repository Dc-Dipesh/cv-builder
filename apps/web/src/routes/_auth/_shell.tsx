import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/layout/app-shell';

export const Route = createFileRoute('/_auth/_shell')({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
