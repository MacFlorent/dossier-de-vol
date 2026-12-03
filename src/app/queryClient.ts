import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { reportError } from '@/app/errors/errorReporter'

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: e => reportError(e, 'query') }),
    mutationCache: new MutationCache({ onError: e => reportError(e, 'mutation') }),
    defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: 1 } },
  })
}
