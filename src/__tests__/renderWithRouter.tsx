import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'

/**
 * Renders a screen that uses router hooks inside a memory router mounted at `/start`.
 * Any navigation away lands on an empty catch-all route; inspect `router.state.location`
 * to assert where the screen navigated.
 */
export function renderWithRouter(ui: ReactElement) {
  const router = createMemoryRouter(
    [
      { path: '/start', element: ui },
      { path: '*', element: null },
    ],
    { initialEntries: ['/start'] },
  )
  const result = render(<RouterProvider router={router} />)
  const location = () => router.state.location.pathname + router.state.location.search
  return { ...result, router, location }
}
