import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { WBPanel } from '../../features/wb/WBPanel'
import type { FlightDossier } from '@/types/dossier'
import type { AircraftWb } from '@/types/aircraft'
import { makeAircraftSnapshot } from '../fixtures/aircraft'

const WB: AircraftWb = {
  emptyWeightPoint: { weightKg: 600, armMm: 800 },
  stations: [
    { name: 'Pilote', armMm: 700, kind: 'dry' },
    { name: 'Carburant', armMm: 850, kind: 'fuel', capacityL: 100 },
  ],
  envelopePoints: [
    { weightKg: 600, armMm: 700 }, { weightKg: 900, armMm: 700 },
    { weightKg: 900, armMm: 900 }, { weightKg: 600, armMm: 900 },
  ],
}

function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Test', date: '2026-01-01', departureTime: '09:00',
    aircraft: makeAircraftSnapshot({ id: 'ac-1', wb: structuredClone(WB) }),
    branches: [], fuelInputs: {},
    loading: { dryKg: { Pilote: 80 }, fuelL: { Carburant: 50 } },
    perfRegulatory: 1, perfInputs: {}, perfExtraAerodromes: [], notes: '',
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('WBPanel — missing data', () => {
  it('shows the missing-data message and no figure when the aircraft has no wb', () => {
    const { container } = render(<WBPanel dossier={makeDossier({ aircraft: makeAircraftSnapshot({ id: 'ac-1', wb: undefined }) })} onUpdate={vi.fn()} />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Compléter l'avion" })).toHaveAttribute('href', '#/aircraft/ac-1')
    expect(container.textContent).not.toMatch(/0 kg/)
  })
})

describe('WBPanel — layout', () => {
  it('does not constrain the page width (homogenized with Carbu/Vols)', () => {
    const { container } = render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    expect(container.querySelector('.max-w-4xl')).not.toBeInTheDocument()
  })

  it('uses the flex-column/scrollable-body shell shared with FuelPanel and BranchesPanel', () => {
    const { container } = render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    expect(container.querySelector('.flex.flex-col.h-full')).toBeInTheDocument()
    expect(container.querySelector('.flex-1.overflow-auto')).toBeInTheDocument()
  })

  it('still shows the aircraft loading table and results', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    expect(screen.getByText('Chargement')).toBeInTheDocument()
    expect(screen.getByText(/Résultats M&C/)).toBeInTheDocument()
  })
})

describe('WBPanel — three W&B points', () => {
  it('renders Sans carburant, Actuel and Plein carburant rows in the results table', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const table = screen.getByTestId('wb-results-table')
    expect(within(table).getByText('Sans carburant')).toBeInTheDocument()
    expect(within(table).getByText('Actuel')).toBeInTheDocument()
    expect(within(table).getByText('Plein carburant')).toBeInTheDocument()
  })

  it('computes the zero-fuel point by zeroing fuel stations while keeping dry load', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const table = screen.getByTestId('wb-results-table')
    // 600 (empty) + 80 (Pilote) + 0 fuel = 680
    expect(within(table).getByText('680.0 kg')).toBeInTheDocument()
  })

  it('computes the current point from the entered loading, as before', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const table = screen.getByTestId('wb-results-table')
    // 600 + 80 + 50L*0.72 = 716
    expect(within(table).getByText('716.0 kg')).toBeInTheDocument()
  })

  it('computes the full-fuel point using each fuel station capacityL', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const table = screen.getByTestId('wb-results-table')
    // 600 + 80 + 100L*0.72 = 752
    expect(within(table).getByText('752.0 kg')).toBeInTheDocument()
  })

  it('shows an informational note and coincident points when there are no fuel stations', () => {
    const dossier = makeDossier()
    dossier.aircraft.wb!.stations = dossier.aircraft.wb!.stations.filter(s => s.kind !== 'fuel')
    render(<WBPanel dossier={dossier} onUpdate={vi.fn()} />)
    expect(screen.getByText('Aucune station carburant — le centrage ne varie pas avec le carburant')).toBeInTheDocument()
  })

  it('bounds each fuel station input by its own capacityL, not a shared figure', () => {
    const dossier = makeDossier()
    dossier.aircraft.wb!.stations = [
      { name: 'Pilote', armMm: 700, kind: 'dry' },
      { name: 'Avant', armMm: 100, kind: 'fuel', capacityL: 80 },
      { name: 'Arrière', armMm: 1120, kind: 'fuel', capacityL: 110 },
    ]
    render(<WBPanel dossier={dossier} onUpdate={vi.fn()} />)
    expect(screen.getByRole('spinbutton', { name: 'Avant (L)' })).toHaveAttribute('max', '80')
    expect(screen.getByRole('spinbutton', { name: 'Arrière (L)' })).toHaveAttribute('max', '110')
  })

  it('clamps a fuel value exceeding the station capacityL to that capacityL', () => {
    const onUpdate = vi.fn()
    render(<WBPanel dossier={makeDossier()} onUpdate={onUpdate} />)
    const input = screen.getByRole('spinbutton', { name: 'Carburant (L)' })
    fireEvent.change(input, { target: { value: '150' } })
    const last = onUpdate.mock.calls.at(-1)![0] as { fuelL: Record<string, number> }
    expect(last.fuelL['Carburant']).toBe(100)
  })
})

describe('WBPanel — envelope graph', () => {
  it('renders axis titles', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    expect(screen.getByText('Masse (kg)')).toBeInTheDocument()
    expect(screen.getByText('CG (mm)')).toBeInTheDocument()
  })

  it('draws exactly three point markers and a dashed trajectory line', () => {
    const { container } = render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const svg = container.querySelector('svg[aria-label="Enveloppe de centrage"]')!
    expect(svg.querySelectorAll('circle')).toHaveLength(3)
    expect(svg.querySelector('line[stroke-dasharray]')).toBeInTheDocument()
  })

  it('shows a legend naming the three points', () => {
    render(<WBPanel dossier={makeDossier()} onUpdate={vi.fn()} />)
    const legend = screen.getByTestId('wb-graph-legend')
    expect(within(legend).getByText('Sans carburant')).toBeInTheDocument()
    expect(within(legend).getByText('Actuel')).toBeInTheDocument()
    expect(within(legend).getByText('Plein carburant')).toBeInTheDocument()
  })

  it('writes a dry load into dryKg and removes the station when the field is emptied', () => {
    const onUpdate = vi.fn()
    render(<WBPanel dossier={makeDossier()} onUpdate={onUpdate} />)
    const input = screen.getAllByRole('spinbutton')[0]
    fireEvent.change(input, { target: { value: '' } })
    expect(onUpdate).toHaveBeenLastCalledWith({ dryKg: {}, fuelL: { Carburant: 50 } })
    fireEvent.change(input, { target: { value: '70' } })
    expect(onUpdate).toHaveBeenLastCalledWith({ dryKg: { Pilote: 70 }, fuelL: { Carburant: 50 } })
  })
})
