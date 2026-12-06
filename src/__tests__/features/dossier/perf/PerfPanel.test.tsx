import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useState, type ReactElement } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import type { AircraftSnapshot, FlightDossier, FlightBranch, FlightAerodrome, FlightSegment } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { aerodromeRepository } from '@/lib/database'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { makeAerodrome as makeDbAerodrome } from '@/__tests__/fixtures/aerodrome'
import { createTestQueryClient } from '@/__tests__/renderWithRouter'
import { computePerf } from '@/lib/aviation/perfCalc'
import { pressureAltitude } from '@/lib/aviation/isa'

function renderPanel(ui: ReactElement) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

import { PerfPanel } from '@/features/dossier/perf/PerfPanel'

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
  afterEach(() => { vi.restoreAllMocks() })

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

  it('shows both Décollage and Atterrissage blocks for the active tab', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText('Décollage')).toBeInTheDocument()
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

  it('refuses a regulatory margin below 1 with an error and no call', () => {
    const onUpdateRegulatory = vi.fn()
    renderPanel(<PerfPanel dossier={makeDossier()} onUpdate={vi.fn()} onUpdateRegulatory={onUpdateRegulatory} onUpdateExtraAerodromes={vi.fn()} />)
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '0.5' } })
    expect(onUpdateRegulatory).not.toHaveBeenCalled()
    expect(screen.getByText('Nombre ≥ 1 attendu')).toBeInTheDocument()
  })

  it('clearing the QNH stores inputs without qnhHpa', async () => {
    const onUpdate = vi.fn()
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    const dossier = makeDossier({ branches: [branch], perfInputs: { LFPN: { surface: 'hard', qnhHpa: 1000 } } })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={onUpdate} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await screen.findByRole('heading', { name: 'LFPN — Toussus' })
    await userEvent.clear(screen.getByLabelText('QNH (hPa)'))
    expect(onUpdate).toHaveBeenLastCalledWith({ LFPN: { surface: 'hard' } })
  })

  it('shows the pressure altitude of 1013 hPa when no QNH is entered', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText(`${Math.round(pressureAltitude(538, 1013))} ft`)).toBeInTheDocument()
  })

  it('typing 0 in the temperature stores oatC 0 and shows 0', async () => {
    const onUpdate = vi.fn()
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={onUpdate} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await screen.findByRole('heading', { name: 'LFPN — Toussus' })
    const field = screen.getByLabelText('Temp (°C)')
    await userEvent.type(field, '0')
    expect(onUpdate).toHaveBeenLastCalledWith({ LFPN: { surface: 'hard', oatC: 0 } })
    expect(field).toHaveValue('0')
  })

  it('asks for the elevation of an aerodrome outside the base and shows no result card', async () => {
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFXX'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText("Élévation inconnue : saisir l'élévation du terrain.")).toBeInTheDocument()
    expect(screen.queryByText('Décollage')).not.toBeInTheDocument()
    expect(screen.queryByText('Atterrissage')).not.toBeInTheDocument()
  })

  it('does not warn about the elevation while the aerodromes load, then shows the results', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    renderPanel(<PerfPanel dossier={makeDossier({ branches: [branch] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.queryByText(/Élévation inconnue/)).not.toBeInTheDocument()
    expect(await screen.findByText('Décollage')).toBeInTheDocument()
    expect(screen.queryByText(/Élévation inconnue/)).not.toBeInTheDocument()
  })

  it('shows the missing-data message at the top with no aerodrome at all', () => {
    const dossier = makeDossier({ aircraft: makeAircraft({ wb: undefined }) })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
  })

  it('shows both the missing-data message and the unknown elevation message', async () => {
    const dossier = makeDossier({ perfExtraAerodromes: ['LFXX'], aircraft: makeAircraft({ wb: undefined }) })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText("Élévation inconnue : saisir l'élévation du terrain.")).toBeInTheDocument()
    expect(screen.getByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
  })

  it('waits for the aerodrome base before showing results, even with a typed elevation', async () => {
    const dossier = makeDossier({ perfExtraAerodromes: ['LFPN'], perfInputs: { LFPN: { surface: 'hard', elevationFt: 300 } } })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(screen.queryByText('Décollage')).not.toBeInTheDocument()
    expect(await screen.findByText('Décollage')).toBeInTheDocument()
  })

  it('shows an error and no result when the aerodrome base cannot be loaded', async () => {
    vi.spyOn(aerodromeRepository, 'list').mockRejectedValue(new Error('boom'))
    const dossier = makeDossier({ perfExtraAerodromes: ['LFPN'], perfInputs: { LFPN: { surface: 'hard', elevationFt: 300 } } })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText('Impossible de charger les aérodromes.')).toBeInTheDocument()
    expect(screen.queryByText('Décollage')).not.toBeInTheDocument()
  })

  it('computes with the entered elevation of an aerodrome outside the base', async () => {
    const dossier = makeDossier({ perfExtraAerodromes: ['LFXX'], perfInputs: { LFXX: { surface: 'hard', elevationFt: 300 } } })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText('Décollage')).toBeInTheDocument()
    expect(screen.queryByText(/Élévation inconnue/)).not.toBeInTheDocument()
  })

  it('picks runway 27 for a 270/15 wind, then takes off with a -10 kt headwind for a 090/10 wind', async () => {
    await aerodromeRepository.saveMany([makeDbAerodrome({
      icao: 'LFRW', name: 'Deux pistes',
      runways: [
        { ident: '09', headingMagDeg: 90, lengthFt: 3000, surface: 'hard' },
        { ident: '27', headingMagDeg: 270, lengthFt: 3000, surface: 'hard' },
      ],
    })])
    const aircraft = makeAircraft({
      performance: {
        takeoff: { weightsKg: [600, 900], pressureAltitudesFt: [0], oatsC: [15], valuesM: [[[300]], [[500]]] },
        landing: { weightsKg: [900], pressureAltitudesFt: [0], oatsC: [15], valuesM: [[[350]]] },
      },
    })
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFRW', 'DEP')] })
    function Harness() {
      const [dossier, setDossier] = useState(makeDossier({ branches: [branch], aircraft }))
      return <PerfPanel dossier={dossier} onUpdate={perfInputs => setDossier(d => ({ ...d, perfInputs }))}
        onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />
    }
    renderPanel(<Harness />)
    await screen.findByRole('heading', { name: 'LFRW — Deux pistes' })
    const dir = screen.getByLabelText(/direction du vent/i)
    const speed = screen.getByLabelText(/force du vent/i)

    fireEvent.change(dir, { target: { value: '270' } })
    fireEvent.change(speed, { target: { value: '15' } })
    expect(screen.getByRole('button', { name: /^27 \(270°/ }).className).toContain('border-amber')

    fireEvent.change(dir, { target: { value: '090' } })
    fireEvent.change(speed, { target: { value: '10' } })
    const takeoff = computePerf(aircraft.performance!.takeoff!, {
      weightKg: 600, pressureAltitudeFt: pressureAltitude(538, 1013), oatC: 15, surfaceGrass: false, headwindKt: -10,
    })
    const noWind = computePerf(aircraft.performance!.takeoff!, {
      weightKg: 600, pressureAltitudeFt: pressureAltitude(538, 1013), oatC: 15, surfaceGrass: false, headwindKt: 0,
    })
    expect(takeoff).toBeGreaterThan(noWind)
    expect(screen.getAllByText(`${takeoff} m`).length).toBeGreaterThan(0)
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

  it('shows the missing-data message and no result card when the aircraft has no wb', async () => {
    const branch = makeBranch({ aerodromes: [makeAerodrome('LFPN', 'DEP')] })
    const dossier = makeDossier({ branches: [branch], aircraft: makeAircraft({ wb: undefined }) })
    renderPanel(<PerfPanel dossier={dossier} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    expect(await screen.findByText('Données manquantes : masse et centrage.')).toBeInTheDocument()
    // The base must have loaded, otherwise the absence of results proves nothing.
    await screen.findByRole('heading', { name: 'LFPN — Toussus' })
    expect(screen.queryByText('Décollage')).not.toBeInTheDocument()
    expect(screen.queryByText('Atterrissage')).not.toBeInTheDocument()
  })

  it('does not carry a half-typed wind over to another aerodrome tab', async () => {
    renderPanel(<PerfPanel dossier={makeDossier({ perfExtraAerodromes: ['LFPN', 'LFPO'] })} onUpdate={vi.fn()} onUpdateRegulatory={vi.fn()} onUpdateExtraAerodromes={vi.fn()} />)
    await screen.findByRole('heading', { name: 'LFPN — Toussus' })
    await userEvent.type(screen.getByLabelText(/direction du vent/i), '27')
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(27)
    await userEvent.click(screen.getByRole('button', { name: 'LFPO' }))
    await screen.findByRole('heading', { name: 'LFPO — Orly' })
    expect(screen.getByLabelText(/direction du vent/i)).toHaveValue(null)
  })
})
