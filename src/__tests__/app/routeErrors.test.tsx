import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes'
import { App } from '@/app/App'
import { createQueryClient } from '@/app/queryClient'
import { ErrorBoundary } from '@/app/errors/ErrorBoundary'
import { subscribeToErrors, type ReportedError } from '@/app/errors/errorReporter'
import { logger } from '@/lib/utils/logger'

// The fleet screen throws during render: a real route, so the real route tree is under test.
vi.mock('@/features/aircraft/AircraftList', () => ({
  AircraftList: () => {
    throw new Error('flotte cassée')
  },
}))

let reports: ReportedError[] = []
let unsubscribe: () => void = () => {}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(logger, 'error').mockImplementation(() => {})
  reports = []
  unsubscribe = subscribeToErrors(r => reports.push(r))
})

afterEach(() => {
  unsubscribe()
  vi.restoreAllMocks()
  window.location.hash = ''
  localStorage.clear()
})

describe('route render errors', () => {
  it("reach the app ErrorBoundary (French fallback + 'render' report)", () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/aircraft'] })
    render(
      <ErrorBoundary>
        <QueryClientProvider client={createQueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ErrorBoundary>,
    )
    expect(screen.getByText('Une erreur est survenue')).toBeInTheDocument()
    expect(screen.getByText('flotte cassée')).toBeInTheDocument()
    expect(screen.queryByText(/Unexpected Application Error/)).not.toBeInTheDocument()
    expect(reports).toEqual([expect.objectContaining({ source: 'render' })])
  })

  it("recover with « Retour à l'accueil » on a fresh router at #/", async () => {
    window.location.hash = '#/aircraft'
    render(
      <ErrorBoundary>
        <QueryClientProvider client={createQueryClient()}>
          <App />
        </QueryClientProvider>
      </ErrorBoundary>,
    )
    expect(screen.getByText('Une erreur est survenue')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: "Retour à l'accueil" }))

    expect(window.location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: '+ Nouveau dossier' })).toBeInTheDocument()
    expect(screen.queryByText('Une erreur est survenue')).not.toBeInTheDocument()
  })
})
