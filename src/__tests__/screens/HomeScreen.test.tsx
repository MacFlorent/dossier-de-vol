import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeScreen } from '../../screens/HomeScreen'
import { saveDossier, listDossiers } from '../../lib/storage'
import { renderWithRouter } from '../renderWithRouter'
import type { FlightDossier } from '@/types/dossier'
import { makeAircraft, makeAircraftSnapshot } from '../fixtures/aircraft'
import { resetDatabase } from '../fixtures/database'
import { aircraftRepository } from '@/lib/database'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12', departureTime: '09:00',
    aircraft: makeAircraftSnapshot({ id: 'ac-1' }),
    branches: [], fuelInputs: {}, loading: {}, perfRegulatory: 1, perfInputs: {}, perfExtraAerodromes: [],
    notes: '', createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

beforeEach(resetDatabase)
afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('HomeScreen — dossiers', () => {
  it('lists saved dossiers with name and date', () => {
    saveDossier(makeDossier())
    renderWithRouter(<HomeScreen />)
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
    expect(screen.getByText('2026-07-12')).toBeInTheDocument()
  })

  it('opens a dossier when its row is clicked', async () => {
    saveDossier(makeDossier())
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByText('Tour Bretagne'))
    expect(location()).toBe('/dossier/d-1/branches')
  })

  it('filters the list by name via the search box', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local' }))
    renderWithRouter(<HomeScreen />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Local')).toBeInTheDocument()
  })

  it('updates the "Dossiers (N)" header count to reflect the active search filter', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local' }))
    renderWithRouter(<HomeScreen />)
    expect(screen.getByText('Dossiers (2)')).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.getByText('Dossiers (1)')).toBeInTheDocument()
  })

  it('shows a no-results message instead of a blank grid when the search matches nothing', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    renderWithRouter(<HomeScreen />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'xyzzy')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Aucun dossier ne correspond à la recherche')).toBeInTheDocument()
    expect(screen.getByText('Dossiers (0)')).toBeInTheDocument()
  })

  it('shows a discreet id fragment only when name and date collide', () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-3', name: 'Autre vol', date: '2026-07-13' }))
    renderWithRouter(<HomeScreen />)
    expect(screen.getByTitle('id: d-1')).toBeInTheDocument()
    expect(screen.getByTitle('id: d-2')).toBeInTheDocument()
    expect(screen.queryByTitle('id: d-3')).not.toBeInTheDocument()
  })

  it('deletes a dossier via its delete button after confirmation', async () => {
    saveDossier(makeDossier())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer tour bretagne/i }))
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
  })

  it('duplicates a dossier, saves the copy and opens it', async () => {
    saveDossier(makeDossier())
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    const copy = listDossiers().find(d => d.name === 'Tour Bretagne (copie)')
    expect(copy).toBeDefined()
    expect(location()).toBe(`/dossier/${copy!.id}/branches`)
  })

  it('exports a dossier via its export button without crashing', async () => {
    saveDossier(makeDossier())
    renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: '↓ Exporter' }))
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
  })

  it('opens the new-dossier modal when "+ Nouveau dossier" is clicked', async () => {
    renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    expect(screen.getByText(/Nouveau dossier — choisir un avion/)).toBeInTheDocument()
    expect(await screen.findByText(/Aucun avion dans la flotte/)).toBeInTheDocument()
  })

  it('creates, saves and opens a dossier for the aircraft picked in the modal', async () => {
    const aircraft = makeAircraft()
    await aircraftRepository.save(aircraft)
    const { location } = renderWithRouter(<HomeScreen />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    await userEvent.click(await screen.findByText('F-BPCT · DR400-120'))
    const [created] = listDossiers()
    expect(created.aircraft).toMatchObject(aircraft)
    expect(created.name).toMatch(/^F-BPCT · DR400-120 \d{4}-\d{2}-\d{2}$/)
    expect(location()).toBe(`/dossier/${created.id}/branches`)
  })
})
