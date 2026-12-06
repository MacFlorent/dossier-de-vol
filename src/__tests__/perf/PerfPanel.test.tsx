import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import type { AircraftSnapshot, FlightDossier, FlightBranch, FlightAerodrome, FlightSegment } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { makeAircraftSnapshot } from '../fixtures/aircraft'
import { aerodromeRepository } from '@/lib/database'
import { resetDatabase } from '../fixtures/database'
import { makeAerodrome as makeDbAerodrome } from '../fixtures/aerodrome'
import { createTestQueryClient } from '../renderWithRouter'

function renderPanel(ui: ReactElement) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

import { PerfPanel } from '../../features/perf/PerfPanel'

function makeAircraft(overrides: Partial<Aircraft> = {}): AircraftSnapshot {
  return makeAircraftSnapshot({
    id: 'ac-1',
    wb: {
      emptyWeightPoint: { weightKg: 600, armMm: 800 },
      stations: [{ name: 'Carburant', armMm: 800, kind: 'fuel', capacityL: 110 }],
      envelopePoints: [
        { weightKg: 600, armMm: 800 }, { weightKg: 900, armMm: 800 },
        { weightKg: 900, armMm: 1000 }, { weightKg: 600, armMm: 1000 },
      ],
    },
    performance: {
      takeoff: { weightsKg: [900], pressureAltitudesFt: [0], oatsC: [15], valuesM: [[[400]]] },
      landing: { weightsKg: [900], pressureAltitudesFt: [0], oatsC: [15], valuesM: [[[350]]] },
    },
    ...overrides,
  })
}

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMagDeg: 0, ...overrides }
}
function makeAerodrome(icao: string, role: FlightAerodrome['role']): FlightAerodrome {
  return { id: icao + role, icao, role }
}
function makeBranch(overrides: Partial<FlightBranch> = {}): FlightBranch {
  return { id: 'b1', label: 'Aller', aerodromes: [], segments: [makeSegment()], notes: '', ...overrides }
}
function makeDossier(overrides: Partial<FlightDossier> = {}): FlightDossier {
  return {
    id: 'd-1', name: 'Test', date: '2026-01-01', departureTime: '09:00',
    aircraft: makeAircraft(),
    branches: [makeBranch()], fuelInputs: {},
    loading: { dryKg: {}, fuelL: {} }, perfRegulatoryFactor: 1.0, perfInputs: {}, perfExtraAerodromes: [], notes: '',
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('PerfPanel', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await resetDatabase()
    await aerodromeRepository.saveMany([
      makeDbAerodrome({
        name: 'Toussus',
        runways: [{ ident: '07', headingMagDeg: 70, lengthFt: 3000, surface: 'hard', todaM: 900, ldaM: 850 }],
      }),
      makeDbAerodrome({ icao: 'LFPO', name: 'Orly', runways: [] }),
      makeDbAerodrome({ icao: 'LFOB', name: 'Beauvais', runways: [] }),
    ])
  })

  it('does not constrain the page width (homogenized with Carbu/Vols/M&C)', () => {
    const { container } = renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(container.querySelector('.max-w-4xl')).not.toBeInTheDocument()
  })

  it('shows the empty state when there are no aerodromes at all', () => {
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByText(/Ajoutez des aérodromes/i)).toBeInTheDocument()
  })

  it('renders one tab per unique aerodrome across branches, excluding OVERFLY', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP'), makeAerodrome('LFPO', 'ARR'), makeAerodrome('LFOB', 'OVERFLY')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByRole('button', { name: /LFPN/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /LFPO/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /LFOB/ })).not.toBeInTheDocument()
  })

  it('never renders two tabs for the same aerodrome, even across roles/branches', () => {
    const branches = [
      makeBranch({ id: 'b1', aerodromes: [makeAerodrome('LFPN', 'DEP'), makeAerodrome('LFPO', 'ARR')] }),
      makeBranch({ id: 'b2', aerodromes: [makeAerodrome('LFPO', 'DEP'), makeAerodrome('LFPN', 'ARR')] }),
    ]
    renderPanel(<PerfPanel dossier={makeDossier({ branches })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getAllByRole('button', { name: /^LFPN/ })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /^LFPO/ })).toHaveLength(1)
  })

  it('orders tabs DEP before ALTERNATE before ARR', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPO', 'ARR'), makeAerodrome('LFOB', 'ALTERNATE'), makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    const labels = screen.getAllByRole('button', { name: /^LF/ }).map(b => b.textContent)
    expect(labels.findIndex(l => l?.includes('LFPN'))).toBeLessThan(labels.findIndex(l => l?.includes('LFOB')))
    expect(labels.findIndex(l => l?.includes('LFOB'))).toBeLessThan(labels.findIndex(l => l?.includes('LFPO')))
  })

  it('shows role badges on automatic tabs', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByText('DEP')).toBeInTheDocument()
  })

  it('does not show a close button on automatic (DEP/ARR/DVRT) tabs', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.queryByLabelText(/supprimer/i)).not.toBeInTheDocument()
  })

  it('shows both Décollage and Atterrissage blocks for the active tab', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByText('Décollage')).toBeInTheDocument()
    expect(screen.getByText('Atterrissage')).toBeInTheDocument()
  })

  it('adding an extra aerodrome via the + button calls onUpdateExtraAerodromes', async () => {
    const onUpdateExtraAerodromes = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={onUpdateExtraAerodromes} />)
    await userEvent.click(screen.getByText('+'))
    await userEvent.type(screen.getByPlaceholderText(/ICAO ou nom/i), 'LFPN')
    await userEvent.click(await screen.findByText('LFPN'))
    expect(onUpdateExtraAerodromes).toHaveBeenCalledWith(['LFPN'])
  })

  it('shows a close button on a manually-added extra aerodrome tab and removes it on click', async () => {
    const onUpdateExtraAerodromes = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFPN'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={onUpdateExtraAerodromes} />)
    const button = screen.getByLabelText(/supprimer/i)
    expect(button.querySelector('svg')).toBeInTheDocument()
    await userEvent.click(button)
    expect(onUpdateExtraAerodromes).toHaveBeenCalledWith([])
  })

  it('changing the regulatory margin calls onUpdateRegulatory with the new value', () => {
    const onUpdateRegulatory = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={onUpdateRegulatory} onUpdateExtraAerodromes={vi.fn()} />)
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '1.15' } })
    expect(onUpdateRegulatory).toHaveBeenCalledWith(1.15)
  })

  it('never writes a regulatory margin below 1', () => {
    const onUpdateRegulatory = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={onUpdateRegulatory} onUpdateExtraAerodromes={vi.fn()} />)
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '0.5' } })
    expect(onUpdateRegulatory).toHaveBeenLastCalledWith(1)
  })

  it('writes 1 when the margin is not finite', () => {
    const onUpdateRegulatory = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={onUpdateRegulatory} onUpdateExtraAerodromes={vi.fn()} />)
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '1e999' } })
    expect(onUpdateRegulatory).toHaveBeenLastCalledWith(1)
  })

  it('titles the aerodrome card with ICAO and name when the aerodrome is in the referential', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'LFPN — Toussus' })).toBeInTheDocument()
  })

  it('proposes the runways of the aerodrome and copies TODA/LDA into the inputs', async () => {
    const onUpdate = vi.fn()
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={onUpdate} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await userEvent.click(await screen.findByRole('button', { name: /^07 \(70°/ }))
    expect(onUpdate).toHaveBeenCalledWith({ LFPN: expect.objectContaining({ selectedRunway: '07', todaM: 900, ldaM: 850 }) })
  })

  it('resolves a non-normalized identifier to its aerodrome and runways', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('lfpn ', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'lfpn — Toussus' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^07 \(70°/ })).toBeInTheDocument()
  })

  it('shows the saved name after a quick edit of a non-normalized identifier', async () => {
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LF XX'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await userEvent.click(screen.getByLabelText('Éditer référentiel'))
    await userEvent.type(await screen.findByLabelText('Nom'), 'Terrain privé')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('heading', { name: 'LF XX — Terrain privé' })).toBeInTheDocument()
    expect((await aerodromeRepository.get('LFXX'))?.name).toBe('Terrain privé')
  })

  it('shows the new name after a quick edit of an unknown aerodrome', async () => {
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFXX'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await userEvent.click(screen.getByLabelText('Éditer référentiel'))
    await userEvent.type(await screen.findByLabelText('Nom'), 'Nouveau terrain')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('heading', { name: 'LFXX — Nouveau terrain' })).toBeInTheDocument()
  })

  it('titles the aerodrome card with the ICAO alone when the aerodrome is not in the referential', async () => {
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFPO', 'LFXX'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    // The known aerodrome getting its name proves the map has loaded; only then is LFXX really unknown.
    expect(await screen.findByRole('heading', { name: 'LFPO — Orly' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'LFXX' }))
    expect(screen.getByRole('heading', { name: 'LFXX' })).toBeInTheDocument()
  })

  it('shows the missing-data message and no result card when the aircraft has no wb', () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    const dossier = makeDossier({ branches: [branch], aircraft: makeAircraft({ wb: undefined }) })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
    expect(screen.queryByText('Décollage')).not.toBeInTheDocument()
    expect(screen.queryByText('Atterrissage')).not.toBeInTheDocument()
  })
})
