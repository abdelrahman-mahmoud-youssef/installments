'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { currentUserKeys } from '@/hooks/use-current-user';
import { isAccessDeniedError, isSubscriptionInactiveError } from '@/lib/api/client';

function isCurrentUserOutdatedError(error: unknown): boolean {
  return isSubscriptionInactiveError(error) || isAccessDeniedError(error);
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => {
    const refreshCurrentUserOn = (error: unknown) => {
      if (isCurrentUserOutdatedError(error)) {
        void client.invalidateQueries({ queryKey: currentUserKeys.all });
      }
    };
    const client: QueryClient = new QueryClient({
      defaultOptions: {
        queries: { staleTime: 30_000, retry: 1 },
      },
      queryCache: new QueryCache({ onError: refreshCurrentUserOn }),
      mutationCache: new MutationCache({ onError: refreshCurrentUserOn }),
    });
    return client;
  });

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
