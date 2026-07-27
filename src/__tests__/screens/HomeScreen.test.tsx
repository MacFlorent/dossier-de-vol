import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HomeScreen } from '../../screens/HomeScreen'
import { saveDossier } from '../../lib/storage'
import type { FlightDossier } from '../../types'

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Tour Bretagne', date: '2026-07-12', departureTime: '09:00',
    aircraft: {
      id: 'ac-1', name: 'DR400', registration: 'F-GABC', snapshotAt: '2026-07-01T00:00:00.000Z',
      characteristics: { regimes: [{ label: '75%', speed: 120, fuelBurn: 30 }] },
      massBalance: { emptyWeight: 600, emptyArm: 800, stations: [], envelopePoints: [] },
      performance: {
        toTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
        ldgTable: { weights: [750], pressureAltitudes: [0], oats: [15], values: [[[300]]] },
      },
    },
    branches: [], fuelInputs: {}, loading: {}, perfRegulatory: 1, perfInputs: {}, perfExtraAerodromes: [],
    notes: '', createdAt: '2026-07-01T00:00:00.000Z', updatedAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('HomeScreen — dossiers', () => {
  it('lists saved dossiers with name and date', () => {
    saveDossier(makeDossier())
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
    expect(screen.getByText('2026-07-12')).toBeInTheDocument()
  })

  it('opens a dossier when its row is clicked', async () => {
    saveDossier(makeDossier())
    const onOpenDossier = vi.fn()
    render(<HomeScreen onOpenDossier={onOpenDossier} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByText('Tour Bretagne'))
    expect(onOpenDossier).toHaveBeenCalledWith(expect.objectContaining({ id: 'd-1' }))
  })

  it('filters the list by name via the search box', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Local')).toBeInTheDocument()
  })

  it('updates the "Dossiers (N)" header count to reflect the active search filter', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    expect(screen.getByText('Dossiers (2)')).toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'local')
    expect(screen.getByText('Dossiers (1)')).toBeInTheDocument()
  })

  it('shows a no-results message instead of a blank grid when the search matches nothing', async () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Tour Bretagne' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.type(screen.getByPlaceholderText('Rechercher un dossier...'), 'xyzzy')
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
    expect(screen.getByText('Aucun dossier ne correspond à la recherche')).toBeInTheDocument()
    expect(screen.getByText('Dossiers (0)')).toBeInTheDocument()
  })

  it('shows a discreet id fragment only when name and date collide', () => {
    saveDossier(makeDossier({ id: 'd-1', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-2', name: 'Local', date: '2026-07-12' }))
    saveDossier(makeDossier({ id: 'd-3', name: 'Autre vol', date: '2026-07-13' }))
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    expect(screen.getByTitle('id: d-1')).toBeInTheDocument()
    expect(screen.getByTitle('id: d-2')).toBeInTheDocument()
    expect(screen.queryByTitle('id: d-3')).not.toBeInTheDocument()
  })

  it('deletes a dossier via its delete button after confirmation', async () => {
    saveDossier(makeDossier())
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /supprimer tour bretagne/i }))
    expect(screen.queryByText('Tour Bretagne')).not.toBeInTheDocument()
  })

  it('duplicates a dossier and opens the copy', async () => {
    saveDossier(makeDossier())
    const onOpenDossier = vi.fn()
    render(<HomeScreen onOpenDossier={onOpenDossier} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Dupliquer' }))
    expect(onOpenDossier).toHaveBeenCalledWith(expect.objectContaining({ name: 'Tour Bretagne (copie)' }))
  })

  it('exports a dossier via its export button without crashing', async () => {
    saveDossier(makeDossier())
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '↓ Exporter' }))
    expect(screen.getByText('Tour Bretagne')).toBeInTheDocument()
  })

  it('opens the new-dossier modal when "+ Nouveau dossier" is clicked', async () => {
    render(<HomeScreen onOpenDossier={vi.fn()} onNewDossier={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: '+ Nouveau dossier' }))
    expect(screen.getByText(/Nouveau dossier — choisir un avion/)).toBeInTheDocument()
  })
})
