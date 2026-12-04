import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

/** Query client for tests: no retry, so a failure shows immediately. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
}

/**
 * Renders a screen that uses router hooks inside a memory router mounted at `/start`,
 * wrapped in a QueryClientProvider (a fresh test client unless `queryClient` is given).
 * Any navigation away lands on an empty catch-all route; inspect `router.state.location`
 * to assert where the screen navigated.
 */
export function renderWithRouter(ui: ReactElement, { queryClient }: { queryClient?: QueryClient } = {}) {
  const client = queryClient ?? createTestQueryClient()
  const router = createMemoryRouter(
    [
      { path: '/start', element: ui },
      { path: '*', element: null },
    ],
    { initialEntries: ['/start'] },
  )
  const result = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const location = () => router.state.location.pathname + router.state.location.search
  return { ...result, router, location, queryClient: client }
}
