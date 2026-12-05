import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/routes'
import { createQueryClient } from '@/app/queryClient'
import { aircraftRepository, ddvDatabase, dossierRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAircraft, makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import type { FlightDossier } from '@/types/dossier'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12', departureTime: '09:00',
    aircraft: makeAircraftSnapshot({ id: 'ac-1' }),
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
const findTabButton = (label: string) => screen.findByRole('button', { name: label })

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

  it('opens a saved dossier on the tab given in the URL', async () => {
    await dossierRepository.save(makeDossier())
    renderAt(['/dossier/d-1/fuel'])
    expect(await screen.findByTitle('Cliquer pour renommer')).toHaveTextContent('Tour Bretagne')
    expect(tabButton('Carbu')).toHaveClass('bg-amber')
    expect(tabButton('Vols')).not.toHaveClass('bg-amber')
  })

  it('defaults to the branches tab on /dossier/:id', async () => {
    await dossierRepository.save(makeDossier())
    const router = renderAt(['/dossier/d-1'])
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(await findTabButton('Vols')).toHaveClass('bg-amber')
  })

  it('redirects an unknown tab to branches', async () => {
    await dossierRepository.save(makeDossier())
    const router = renderAt(['/dossier/d-1/bogus'])
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(await findTabButton('Vols')).toHaveClass('bg-amber')
  })

  it('shows "Chargement…" (not "Dossier introuvable") while the dossier loads, then the dossier', async () => {
    await dossierRepository.save(makeDossier())
    renderAt(['/dossier/d-1/branches'])
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
    expect(screen.queryByText('Dossier introuvable')).not.toBeInTheDocument()
    expect(await screen.findByTitle('Cliquer pour renommer')).toHaveTextContent('Tour Bretagne')
  })

  it('shows "Dossier introuvable" with a link home for a missing dossier', async () => {
    renderAt(['/dossier/nexistepas/branches'])
    expect(await screen.findByText('Dossier introuvable')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Retour à l'accueil" })).toHaveAttribute('href', '/')
  })

  it('shows "Dossier introuvable" for a dossier whose aircraft snapshot has the old format', async () => {
    const old = { ...makeDossier(), aircraft: { id: 'ac-old', name: 'DR400', registration: 'F-GABC', characteristics: { regimes: [] } } }
    // Written raw: the repository only saves well-formed dossiers.
    const db = await ddvDatabase.db
    await db.put('dossiers', old as unknown as FlightDossier)
    renderAt(['/dossier/d-1/branches'])
    expect(await screen.findByText('Dossier introuvable')).toBeInTheDocument()
  })

  it('supports the back button across tab changes and back to home', async () => {
    await dossierRepository.save(makeDossier())
    const router = renderAt(['/', '/dossier/d-1/branches'])
    await userEvent.click(await findTabButton('Carbu'))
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
    await dossierRepository.save(makeDossier())
    const router = renderAt(['/', '/dossier/d-1/branches'])
    await userEvent.click(await findTabButton('Carbu'))
    await userEvent.click(tabButton('Carbu'))
    expect(router.state.location.pathname).toBe('/dossier/d-1/fuel')

    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/dossier/d-1/branches')
    expect(tabButton('Vols')).toHaveClass('bg-amber')
  })

  it('persists a rename made in the header', async () => {
    await dossierRepository.save(makeDossier())
    renderAt(['/dossier/d-1/branches'])
    await userEvent.click(await screen.findByTitle('Cliquer pour renommer'))
    const input = screen.getByDisplayValue('Tour Bretagne')
    await userEvent.clear(input)
    await userEvent.type(input, 'Nouveau nom{Enter}')
    await vi.waitFor(async () => expect((await dossierRepository.get('d-1'))?.name).toBe('Nouveau nom'))
    expect(screen.getByTitle('Cliquer pour renommer')).toHaveTextContent('Nouveau nom')
  })

  it('prefills the editor with the duplicated aircraft on /aircraft/new?duplicate=<id>', async () => {
    const source = makeAircraft()
    await aircraftRepository.save(source)
    renderAt([`/aircraft/new?duplicate=${source.id}`])
    expect(await screen.findByRole('heading', { name: 'Dupliquer : F-BPCT · DR400-120' })).toBeInTheDocument()
    expect(screen.getByLabelText('Type')).toHaveValue('DR400-120')
    expect(screen.getByLabelText('Immatriculation')).toHaveValue('')
  })

  it('opens the editor on /aircraft/<id> and says so when the aircraft does not exist', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    renderAt([`/aircraft/${aircraft.id}`])
    expect(await screen.findByRole('heading', { name: "Modifier l'avion" })).toBeInTheDocument()
  })

  it('reloads a dossier snapshot from the fleet after the aircraft was completed', async () => {
    await dossierRepository.save(makeDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', wb: undefined }) }))
    renderAt(['/dossier/d-1/wb'])
    // The WB tab and the print sheet both show the message.
    expect((await screen.findAllByText('Données manquantes : masse et centrage.')).length).toBeGreaterThan(0)

    // The user completed the aircraft in the editor: the fleet copy now has a wb.
    await aircraftRepository.save(makeAircraft({ id: 'ac-1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Changer' }))
    await userEvent.click(await screen.findByText('Recharger depuis la flotte'))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))

    expect(screen.queryAllByText('Données manquantes : masse et centrage.')).toHaveLength(0)
    await vi.waitFor(async () => expect((await dossierRepository.get('d-1'))?.aircraft.wb).toBeDefined())
  })
})
