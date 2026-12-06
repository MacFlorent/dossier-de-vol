import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'

import { FuelPanel } from '@/features/dossier/fuel/FuelPanel'
import type { AircraftSnapshot, FlightDossier, FlightBranch, FuelInputs, FlightSegment } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { aircraftRepository, aerodromeRepository } from '@/lib/database'
import { aerodromeKeys } from '@/features/aerodromes/queries'
import { makeAircraft as makeAircraftFixture, makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { resetDatabase } from '@/__tests__/fixtures/database'
import { renderWithRouter, createTestQueryClient } from '@/__tests__/renderWithRouter'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

function renderPanel(ui: ReactElement, queryClient: QueryClient = createTestQueryClient()) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

function makeAircraft(overrides: Partial<Aircraft> = {}): AircraftSnapshot {
  return makeAircraftSnapshot({
    id: 'ac-1',
    regimes: [{ label: '75%', tasKt: 120, fuelBurnLH: 30 }],
    wb: {
      emptyWeightPoint: { weightKg: 600, armMm: 800 },
      stations: [{ name: 'Carburant', armMm: 800, kind: 'fuel', capacityL: 110 }],
      envelopePoints: [
        { weightKg: 600, armMm: 800 }, { weightKg: 900, armMm: 800 },
        { weightKg: 900, armMm: 1000 }, { weightKg: 600, armMm: 1000 },
      ],
    },
    ...overrides,
  })
}

function makeOtherAircraft(): Aircraft {
  return makeAircraftFixture({
    id: 'ac-2', registration: 'F-GXYZ', type: 'C172',
    regimes: [{ label: '75%', tasKt: 110, fuelBurnLH: 28 }],
  })
}

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270, ...overrides }
}

function makeBranch(overrides: Partial<FlightBranch> = {}): FlightBranch {
  return { id: 'b1', label: 'Aller', aerodromes: [], segments: [makeSegment()], notes: '', ...overrides }
}

function makeFuelInputs(overrides: Partial<FuelInputs> = {}): FuelInputs {
  return {
    pilotFactorPct: 0, taxiMin: 10, landingMin: 15,
    alternateLandingMin: 15, extras: [], reserveMode: 'day',
    ...overrides,
  }
}

function makeDossier(
  branches: FlightBranch[],
  fuelInputs: Record<string, FuelInputs> = {},
  aircraft: AircraftSnapshot = makeAircraft(),
): FlightDossier {
  return {
    id: 'dos-1', name: 'Test', date: '2026-06-17', departureTime: '09:00',
    aircraft,
    branches, fuelInputs,
    loading: { dryKg: {}, fuelL: {} }, perfRegulatoryFactor: 1.0, perfInputs: {}, perfExtraAerodromes: [], notes: '',
    createdAt: '2026-06-17T00:00:00Z', updatedAt: '2026-06-17T00:00:00Z',
  }
}

describe('FuelPanel', () => {
  beforeEach(async () => {
    await resetDatabase()
    await aerodromeRepository.save(makeAerodrome({ icao: 'LFPO', name: 'Paris Orly' }))
  })

  describe('flight tab bar', () => {
    it('is visible even with a single branch', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'Aller' })).toBeInTheDocument()
    })
  })

  describe('Résumé — Autonomie requise (haut de page)', () => {
    it('shows total distance, raw flight time and real flight time', () => {
      const branch = makeBranch({
        segments: [makeSegment({ id: 's1', distanceNm: 60 }), makeSegment({ id: 's2', distanceNm: 60 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Distance totale')).toBeInTheDocument()
      expect(screen.getByText(/120\s*nm/)).toBeInTheDocument()
      expect(screen.getByText('Temps de vol brut')).toBeInTheDocument()
      expect(screen.getByText('Temps de vol réel')).toBeInTheDocument()
    })

    it('renders the autonomy summary card before the Appareil block', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      const { container } = renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      const headings = Array.from(container.querySelectorAll('h2')).map(h => h.textContent)
      expect(headings.indexOf('Autonomie requise')).toBeGreaterThanOrEqual(0)
      expect(headings.indexOf('Autonomie requise')).toBeLessThan(headings.indexOf('Appareil'))
      expect(headings.filter(h => h === 'Autonomie requise')).toHaveLength(1)
    })
  })

  describe('missing aircraft data', () => {
    it('shows the missing-regime message instead of the results when the aircraft has no regime', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() }, makeAircraft({ regimes: [] }))
      const { container } = renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Données manquantes : régime de croisière.')).toBeInTheDocument()
      expect(screen.queryByText('Autonomie requise')).not.toBeInTheDocument()
      expect(container.textContent).not.toMatch(/NaN|undefined/)
    })

    it('shows an unknown capacity and max endurance as "—" when the aircraft has no wb', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() }, makeAircraft({ wb: undefined }))
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Autonomie max').nextSibling).toHaveTextContent(/^—$/)
      for (const label of screen.getAllByText('Capacité')) expect(label.nextSibling).toHaveTextContent(/^—$/)
    })
  })

  describe('Bloc 1 — Appareil', () => {
    beforeEach(resetDatabase)

    it('shows Facteur pilote input', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByLabelText(/Facteur pilote/i)).toBeInTheDocument()
    })

    it('shows the aircraft label', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('F-BPCT · DR400-120')).toBeInTheDocument()
    })

    it('does not show a "Changer" button when onChangeAircraft is not provided', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.queryByRole('button', { name: 'Changer' })).not.toBeInTheDocument()
    })

    it('opens the change-aircraft modal listing the fleet when "Changer" is clicked', async () => {
      await aircraftRepository.save(makeOtherAircraft())
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderWithRouter(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} onChangeAircraft={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: 'Changer' }))
      expect(screen.getByText("Changer d'avion")).toBeInTheDocument()
      expect(await screen.findByText('F-GXYZ · C172')).toBeInTheDocument()
    })

    it('calls onChangeAircraft with the selected aircraft after confirmation', async () => {
      const other = makeOtherAircraft()
      await aircraftRepository.save(other)
      const onChangeAircraft = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderWithRouter(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} onChangeAircraft={onChangeAircraft} />)
      await userEvent.click(screen.getByRole('button', { name: 'Changer' }))
      await userEvent.click(await screen.findByText('F-GXYZ · C172'))
      await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }))
      expect(onChangeAircraft).toHaveBeenCalledWith(other)
    })
  })

  describe('Bloc 2 — Segments', () => {
    it('shows segment name as an editable input', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByDisplayValue('Vol')).toBeInTheDocument()
    })

    it('shows distance and heading as editable inputs', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByLabelText(/Dist \(nm\)/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/Cap°M/i)).toBeInTheDocument()
    })

    it('calls onUpdateBranches when the segment name is edited', async () => {
      const onUpdateBranches = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={onUpdateBranches} />)
      const nameInput = screen.getByDisplayValue('Vol')
      await userEvent.type(nameInput, 'X')
      expect(onUpdateBranches).toHaveBeenCalled()
    })

    it('adds a segment when "+ Segment" is clicked', async () => {
      const onUpdateBranches = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={onUpdateBranches} />)
      await userEvent.click(screen.getByText('+ Segment'))
      const updated = onUpdateBranches.mock.calls[0][0] as FlightBranch[]
      expect(updated[0].segments).toHaveLength(2)
    })

    it('shows wind direction and speed inputs', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getAllByLabelText(/Direction du vent/i)[0]).toBeInTheDocument()
      expect(screen.getAllByLabelText(/Force du vent/i)[0]).toBeInTheDocument()
    })

    it('calls onUpdateBranches when wind direction changes', async () => {
      const onUpdateBranches = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={onUpdateBranches} />)
      const dirInput = screen.getAllByLabelText(/Direction du vent/i)[0]
      const speedInput = screen.getAllByLabelText(/Force du vent/i)[0]
      await userEvent.type(dirInput, '270')
      await userEvent.type(speedInput, '10')
      expect(onUpdateBranches).toHaveBeenCalled()
    })
  })

  describe('incomplete branch', () => {
    const incomplete = () => makeBranch({ segments: [makeSegment({ distanceNm: undefined })] })

    it('shows the missing-data notice instead of the computed figures', () => {
      const dossier = makeDossier([incomplete()], { b1: makeFuelInputs() })
      const { container } = renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Distance ou cap manquant sur un segment : carburant non calculé.')).toBeInTheDocument()
      expect(screen.queryByText('Essence requise')).not.toBeInTheDocument()
      expect(screen.queryByText('Temps vol brut')).not.toBeInTheDocument()
      expect(container.textContent).not.toMatch(/NaN|undefined/)
    })

    it('keeps the segments list editable', async () => {
      const onUpdateBranches = vi.fn()
      const dossier = makeDossier([incomplete()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={onUpdateBranches} />)
      expect(screen.getByLabelText(/Dist \(nm\)/i)).toBeInTheDocument()
      await userEvent.click(screen.getByText('+ Segment'))
      expect(onUpdateBranches).toHaveBeenCalled()
    })

    it('keeps the alternate segment editable', () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', icao: 'LFPO', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: undefined })],
      })
      renderPanel(<FuelPanel dossier={makeDossier([branch], { b1: makeFuelInputs() })} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByText('Distance ou cap manquant sur un segment : carburant non calculé.')).toBeInTheDocument()
      // Both segment cards (en-route and alternate) are rendered
      expect(screen.getAllByRole('button', { name: 'Replier segment' })).toHaveLength(2)
      expect(screen.getByLabelText(/Intégration alt\./i)).toBeInTheDocument()
    })
  })

  describe('Bloc 3 — Temps complémentaires', () => {
    it('shows Roulage déc. and Intégration att. inputs', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByLabelText(/Roulage déc\./i)).toBeInTheDocument()
      expect(screen.getByLabelText(/Intégration att\./i)).toBeInTheDocument()
    })

    it('shows the remove button for an existing phase supplémentaire as a trash icon and removes it', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], {
        b1: makeFuelInputs({ extras: [{ id: 'e1', label: 'Attente', durationMin: 5 }] }),
      })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      const removeButton = screen.getByRole('button', { name: /supprimer phase/i })
      expect(removeButton.querySelector('svg')).toBeInTheDocument()
      await userEvent.click(removeButton)
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last['b1'].extras).toHaveLength(0)
    })
  })

  describe('Bloc 4 — Déroutement planifié', () => {
    it('Intégration alt. is hidden when no ALTERNATE segment', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.queryByLabelText(/Intégration alt\./i)).not.toBeInTheDocument()
    })

    it('shows Intégration alt. when ALTERNATE segment exists', () => {
      const branch = makeBranch({
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByLabelText(/Intégration alt\./i)).toBeInTheDocument()
    })

    it('shows a formatted alternate label with OACI and aerodrome name', async () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', icao: 'LFPO', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(await screen.findByText('Déroutement planifié LFPO Paris Orly')).toBeInTheDocument()
    })

    it('resolves a non-normalized alternate identifier to its name', async () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', icao: 'lfpo', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(await screen.findByText('Déroutement planifié lfpo Paris Orly')).toBeInTheDocument()
    })

    it('shows the OACI code alone when the alternate aerodrome is not in the database', async () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', icao: 'LFOB', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      const queryClient = createTestQueryClient()
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />, queryClient)
      await vi.waitFor(() => expect(queryClient.getQueryState(aerodromeKeys.all)?.status).toBe('success'))
      expect(screen.getByText('Déroutement planifié LFOB')).toBeInTheDocument()
    })

    it('does not render an editable name input for the alternate segment', () => {
      const branch = makeBranch({
        aerodromes: [{ id: 'a1', icao: 'LFPO', role: 'ALTERNATE' }],
        segments: [makeSegment(), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })],
      })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      const alternateCard = screen.getByText('Déroutement planifié').parentElement as HTMLElement
      expect(within(alternateCard).queryByPlaceholderText('Nom du segment')).not.toBeInTheDocument()
    })
  })

  describe('Bloc 5 — Réserve réglementaire', () => {
    it('shows Jour and Nuit toggle buttons', () => {
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByRole('button', { name: /Jour/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Nuit/i })).toBeInTheDocument()
    })

    it('clicking Nuit calls onUpdate with reserveMode: night', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /Nuit/i }))
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last['b1'].reserveMode).toBe('night')
    })

    it('clicking « + Ajouter phase » adds a default extra phase to the active branch', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /Ajouter phase/i }))
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last['b1'].extras).toEqual([{ id: expect.any(String), label: '', durationMin: 15 }])
    })
  })

  describe('multi-branch tab bar', () => {
    function makeTwo() {
      const b1 = makeBranch({ id: 'b1', label: 'Aller' })
      const b2 = makeBranch({ id: 'b2', label: 'Retour', segments: [makeSegment({ id: 's2', distanceNm: 80 })] })
      return { dossier: makeDossier([b1, b2], { b1: makeFuelInputs(), b2: makeFuelInputs() }) }
    }

    it('renders a tab button for each branch', () => {
      renderPanel(<FuelPanel dossier={makeTwo().dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'Aller' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Retour' })).toBeInTheDocument()
    })

    it('calls onUpdate with the active branch key when taxiMin changes', async () => {
      const onUpdate = vi.fn()
      renderPanel(<FuelPanel dossier={makeTwo().dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
      const taxiInput = screen.getByLabelText(/Roulage déc\./i)
      await userEvent.clear(taxiInput)
      await userEvent.type(taxiInput, '15')
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last).toHaveProperty('b2')
    })
  })

  describe('required numeric inputs', () => {
    it('does not save a non-finite value and shows the error', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      const input = screen.getByLabelText(/Roulage déc\./i)
      await userEvent.clear(input)
      await userEvent.click(input)
      await userEvent.paste('1e999')
      expect(onUpdate).not.toHaveBeenCalled()
      expect(screen.getByText('Nombre ≥ 0 attendu')).toBeInTheDocument()
    })

    it('does not save a negative pilot factor', async () => {
      const onUpdate = vi.fn()
      const dossier = makeDossier([makeBranch()], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      const input = screen.getByLabelText(/Facteur pilote/i)
      await userEvent.clear(input)
      await userEvent.type(input, '-5')
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('updates only the edited phase duration of the active branch', async () => {
      const onUpdate = vi.fn()
      const extra = { id: 'e1', label: 'Attente', durationMin: 15 }
      const b1 = makeBranch({ id: 'b1', label: 'Aller' })
      const b2 = makeBranch({ id: 'b2', label: 'Retour' })
      const f1 = makeFuelInputs()
      const dossier = makeDossier([b1, b2], { b1: f1, b2: makeFuelInputs({ extras: [extra] }) })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={onUpdate} onUpdateBranches={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
      const input = screen.getByLabelText('Durée de la phase (min)')
      await userEvent.clear(input)
      await userEvent.type(input, '5')
      const last = onUpdate.mock.calls.at(-1)![0] as Record<string, FuelInputs>
      expect(last['b2'].extras[0].durationMin).toBe(5)
      expect(last['b1']).toBe(f1)
    })

    it('discards a rejected draft when switching to another branch with the same value', async () => {
      const b1 = makeBranch({ id: 'b1', label: 'Aller' })
      const b2 = makeBranch({ id: 'b2', label: 'Retour' })
      const dossier = makeDossier([b1, b2], { b1: makeFuelInputs(), b2: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={vi.fn()} />)
      const input = screen.getByLabelText(/Roulage déc\./i)
      await userEvent.clear(input)
      await userEvent.type(input, 'abc')
      await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
      expect(screen.getByLabelText(/Roulage déc\./i)).toHaveValue('10')
      expect(screen.queryByText('Nombre ≥ 0 attendu')).not.toBeInTheDocument()
    })
  })

  describe('alternate segment edit', () => {
    it('calls onUpdateBranches with only the alternate segment changed', async () => {
      const onUpdateBranches = vi.fn()
      const enroute = makeSegment()
      const alt = makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 20 })
      const branch = makeBranch({ segments: [enroute, alt] })
      const dossier = makeDossier([branch], { b1: makeFuelInputs() })
      renderPanel(<FuelPanel dossier={dossier} onUpdate={vi.fn()} onUpdateBranches={onUpdateBranches} />)
      const altCard = screen.getByText('Déroutement planifié').parentElement as HTMLElement
      const dist = within(altCard).getByLabelText(/Dist \(nm\)/i)
      fireEvent.change(dist, { target: { value: '30' } })
      const last = onUpdateBranches.mock.calls.at(-1)![0] as FlightBranch[]
      expect(last[0].segments[0]).toBe(enroute)
      expect(last[0].segments[1]).toMatchObject({ id: 's2', distanceNm: 30 })
    })
  })
})
