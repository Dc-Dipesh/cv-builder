import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-error';

export function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Retrying cannot fix a 4xx; it only delays the message.
        retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status),
      },
    },
    // Almost every change shows up in several places: a payment moves a balance, a report, a list
    // and the activity log. Refreshing whatever is on screen is simpler than naming them all.
    mutationCache: new MutationCache({
      onSuccess: () => {
        void queryClient.invalidateQueries();
      },
    }),
  });
  return queryClient;
}
