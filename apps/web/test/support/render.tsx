import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { Toaster } from 'sonner';
import { createQueryClient } from '@/app/query-client';
import { createAppRouter } from '@/app/router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { onSessionEnded } from '@/features/auth/session';

/** The whole app at one address, talking to the MSW server. */
export function renderApp(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  const router = createAppRouter(queryClient, createMemoryHistory({ initialEntries: [path] }));
  onSessionEnded(() => {
    queryClient.clear();
    void router.invalidate();
  });
  render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { router, path: () => router.state.location.pathname };
}

/** One component with its own query client, for dialogs that need no route. */
export function renderWithQueries(children: React.ReactNode) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      {children}
      <Toaster />
    </QueryClientProvider>,
  );
}
