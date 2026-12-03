import { describe, it, expect, afterEach, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes'
import { createQueryClient } from '@/app/queryClient'
import { saveDossier, getDossier } from '@/lib/storage'
import { aircraftRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft as makeAircraftV2 } from '@/__tests__/fixtures/aircraft'
import type { Aircraft, FlightDossier } from '@/types'

function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'ac-1', name: 'DR400', registration: 'F-GABC',
    characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
    massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
    performance: {
      toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
    },
    ...overrides,
  }
}

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12', departureTime: '09:00',
    aircraft: { ...makeAircraft(), snapshotAt: '2026-07-01T00:00:00.000Z' },
    branches: [], fuelInputs: {}, loading: {}, perfRegulatory: 1, perfInputs: {}, perfExtraAerodromes: [],
    notes: '', createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

function renderAt(initialEntries: string[]) {
  const router = createMemoryRouter(routes, { initialEntries, initialIndex: initialEntries.length - 1 })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const tabButton = (label: string) => screen.getByRole('button', { name: label })

beforeEach(resetDatabase)
afterEach(() => localStorage.clear())

describe('routes', () => {
  it('renders the home screen on /', () => {
    renderAt(['/'])
    expect(screen.getByRole('button', { name: '+ Nouveau dossier' })).toBeInTheDocument()
  })

  it('renders the fleet screen on /aircraft', () => {
    renderAt(['/aircraft'])
    expect(screen.getByRole('heading', { name: 'Flotte' })).toBeInTheDocument()
  })

  it('redirects unknown paths to home', () => {
    const router = renderAt(['/inconnu'])
    expect(router.state.location.pathname).toBe('/')
    expect(screen.getByRole('button', { name: '+ Nouveau dossier' })).toBeInTheDocument()
  })

  it('opens a saved dossier on the tab given in the URL', () => {
    saveDossier(makeDossier())
    renderAt(['/dossier/d-1/fuel'])
    expect(screen.getByTitle('Cliquer pour renommer')).toHaveTextContent('Tour Bretagne')
    expect(tabButton('Carbu')).toHaveClass('bg-amber')
    expect(tabButton('Vols')).not.toHaveClass('bg-amber')
  })

  it('defaults to the branches tab on /dossier/:id', () => {
    saveDossier(makeDossier())
    const router = renderAt(['/dossier/d-1'])
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(tabButton('Vols')).toHaveClass('bg-amber')
  })

  it('redirects an unknown tab to branches', () => {
    saveDossier(makeDossier())
    const router = renderAt(['/dossier/d-1/bogus'])
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(tabButton('Vols')).toHaveClass('bg-amber')
  })

  it('shows "Dossier introuvable" with a link home for a missing dossier', () => {
    renderAt(['/dossier/nexistepas/branches'])
    expect(screen.getByText('Dossier introuvable')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Retour à l'accueil" })).toHaveAttribute('href', '/')
  })

  it('supports the back button across tab changes and back to home', async () => {
    saveDossier(makeDossier())
    const router = renderAt(['/', '/dossier/d-1/branches'])
    await userEvent.click(tabButton('Carbu'))
    expect(router.state.location.pathname).toBe('/dossier/d-1/fuel')
    expect(tabButton('Carbu')).toHaveClass('bg-amber')

    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(tabButton('Vols')).toHaveClass('bg-amber')

    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/')
    expect(screen.getByRole('button', { name: '+ Nouveau dossier' })).toBeInTheDocument()
  })

  it('does not add a history entry when the active tab is clicked again', async () => {
    saveDossier(makeDossier())
    const router = renderAt(['/', '/dossier/d-1/branches'])
    await userEvent.click(tabButton('Carbu'))
    await userEvent.click(tabButton('Carbu'))
    expect(router.state.location.pathname).toBe('/dossier/d-1/fuel')

    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(tabButton('Vols')).toHaveClass('bg-amber')
  })

  it('persists a rename made in the header', async () => {
    saveDossier(makeDossier())
    renderAt(['/dossier/d-1/branches'])
    await userEvent.click(screen.getByTitle('Cliquer pour renommer'))
    const input = screen.getByDisplayValue('Tour Bretagne')
    await userEvent.clear(input)
    await userEvent.type(input, 'Nouveau nom{Enter}')
    expect(getDossier('d-1')?.name).toBe('Nouveau nom')
    expect(screen.getByTitle('Cliquer pour renommer')).toHaveTextContent('Nouveau nom')
  })

  it('prefills the editor with the duplicated aircraft on /aircraft/new?duplicate=<id>', async () => {
    const source = makeAircraftV2()
    await aircraftRepository.save(source)
    renderAt([`/aircraft/new?duplicate=${source.id}`])
    expect(await screen.findByRole('heading', { name: 'Dupliquer : F-BPCT · DR400-120' })).toBeInTheDocument()
    expect(screen.getByLabelText('Type')).toHaveValue('DR400-120')
    expect(screen.getByLabelText('Immatriculation')).toHaveValue('')
  })

  it('opens the editor on /aircraft/<id> and says so when the aircraft does not exist', async () => {
    const aircraft = makeAircraftV2()
    await aircraftRepository.save(aircraft)
    renderAt([`/aircraft/${aircraft.id}`])
    expect(await screen.findByRole('heading', { name: "Modifier l'avion" })).toBeInTheDocument()
  })
})
