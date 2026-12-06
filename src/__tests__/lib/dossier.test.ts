import { describe, it, expect } from 'vitest'
import { applyAircraftChange, duplicateDossier, isDossier } from '@/lib/dossier'
import { createFuelInputs } from '@/lib/fuel'
import { createWbLoading, retainWbLoading } from '@/lib/wb'
import type { FlightDossier, FlightSegment } from '@/types/dossier'
import type { Aircraft } from '@/types/aircraft'
import { DossierFactory } from '@/types/dossier'
import { makeAircraft, makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { makeDossier } from '@/__tests__/fixtures/dossier'

const defaultSegment: FlightSegment = { id: 's1', role: 'ENROUTE', name: 'Vol' }

const oldAircraft = makeAircraftSnapshot({ id: 'ac-old' })

const newAircraft: Aircraft = makeAircraft({
  id: 'ac-new', registration: 'F-WXYZ', type: 'DR42',
  wb: {
    emptyWeightPoint: { weightKg: 700, armMm: 350 },
    stations: [{ name: 'Passager', armMm: 320, kind: 'dry' }],
    envelopePoints: [],
  },
})

const baseDossier: FlightDossier = {
  id: 'd-1', name: 'Test', date: '2026-06-18', departureTime: '',
  aircraft: oldAircraft,
  branches: [
    { id: 'b1', label: 'Aller', aerodromes: [], segments: [defaultSegment], notes: '' },
    { id: 'b2', label: 'Retour', aerodromes: [], segments: [defaultSegment], notes: '' },
  ],
  fuelInputs: {
    'b1': { pilotFactorPct: 0, taxiMin: 15, landingMin: 15, alternateLandingMin: 15, extras: [], reserveMode: 'day' },
    'b2': { pilotFactorPct: 0, taxiMin: 10, landingMin: 15, alternateLandingMin: 15, extras: [], reserveMode: 'night' },
  },
  loading: { dryKg: { Pilote: 80 }, fuelL: {} },
  perfRegulatoryFactor: 1.15,
  perfInputs: { 'b1': { surface: 'hard', wind: { directionDeg: 270, speedKt: 5 } } },
  perfExtraAerodromes: [],
  notes: 'vol test',
  createdAt: '2026-06-18T10:00:00.000Z',
  updatedAt: '2026-06-18T10:00:00.000Z',
}

describe('applyAircraftChange', () => {
  it('replaces the aircraft with a new snapshot', () => {
    const result = applyAircraftChange(baseDossier, newAircraft)
    expect(result.aircraft.id).toBe('ac-new')
    expect(result.aircraft.snapshotAt).toBeDefined()
  })

  it('preserves fuelInputs fields (pilotFactorPct, taxiMin, extras, reserveMode)', () => {
    const result = applyAircraftChange(baseDossier, newAircraft)
    expect(result.fuelInputs['b1'].taxiMin).toBe(15)
    expect(result.fuelInputs['b1'].pilotFactorPct).toBe(0)
    expect(result.fuelInputs['b1'].reserveMode).toBe('day')
    expect(result.fuelInputs['b2'].reserveMode).toBe('night')
  })

  it('starts another aircraft with an empty loading', () => {
    const result = applyAircraftChange(baseDossier, newAircraft)
    expect(result.loading).toEqual(createWbLoading())
  })

  it('empties the loading when the new aircraft has no wb', () => {
    expect(applyAircraftChange(baseDossier, makeAircraft({ wb: undefined })).loading).toEqual(createWbLoading())
  })

  it('clears perfInputs', () => {
    expect(applyAircraftChange(baseDossier, newAircraft).perfInputs).toEqual({})
  })

  it('preserves branches, notes, perfRegulatoryFactor', () => {
    const result = applyAircraftChange(baseDossier, newAircraft)
    expect(result.branches).toBe(baseDossier.branches)
    expect(result.notes).toBe('vol test')
    expect(result.perfRegulatoryFactor).toBe(1.15)
  })

  it('updates updatedAt', () => {
    expect(applyAircraftChange(baseDossier, newAircraft).updatedAt).not.toBe(baseDossier.updatedAt)
  })
})

describe('applyAircraftChange — reload of the same aircraft', () => {
  const reloaded: Aircraft = makeAircraft({
    id: 'ac-old',
    wb: {
      emptyWeightPoint: { weightKg: 700, armMm: 350 },
      stations: [
        { name: 'Pilote', armMm: 300, kind: 'dry' },
        { name: 'Bagages', armMm: 900, kind: 'dry' },
      ],
      envelopePoints: [],
    },
  })

  it('keeps the loading of stations that still exist, drops the renamed ones', () => {
    const dossier = { ...baseDossier, loading: { dryKg: { Pilote: 80, Obsolete: 12 }, fuelL: {} } }
    expect(applyAircraftChange(dossier, reloaded).loading).toEqual(retainWbLoading(dossier.loading, reloaded.wb))
    expect(applyAircraftChange(dossier, reloaded).loading).toEqual({ dryKg: { Pilote: 80 }, fuelL: {} })
  })

  it('keeps perfInputs', () => {
    expect(applyAircraftChange(baseDossier, reloaded).perfInputs).toBe(baseDossier.perfInputs)
  })

  it('refreshes the snapshot with the fleet data', () => {
    expect(applyAircraftChange(baseDossier, reloaded).aircraft.wb).toEqual(reloaded.wb)
  })

  it('still resets loading and perfInputs for a different aircraft', () => {
    const result = applyAircraftChange(baseDossier, { ...reloaded, id: 'ac-other' })
    expect(result.loading).toEqual(createWbLoading())
    expect(result.perfInputs).toEqual({})
  })
})

describe('DossierFactory.create', () => {
  const twoStationAircraft: Aircraft = {
    ...newAircraft,
    wb: {
      ...newAircraft.wb!,
      stations: [
        { name: 'Pilote', armMm: 300, kind: 'dry' },
        { name: 'Bagages', armMm: 500, kind: 'dry' },
      ],
    },
  }
  const now = new Date('2026-12-02T10:00:00Z')

  it('builds a fresh dossier from the aircraft at the given date', () => {
    const result = DossierFactory.create(twoStationAircraft, now)
    expect(result.date).toBe('2026-12-02')
    expect(result.name).toBe('F-WXYZ · DR42 2026-12-02')
    expect(result.branches).toHaveLength(1)
    const [branch] = result.branches
    expect(branch.label).toBe('Aller')
    expect(branch.segments).toHaveLength(1)
    expect(branch.segments[0].role).toBe('ENROUTE')
    expect(result.fuelInputs[branch.id]).toEqual(createFuelInputs())
    expect(result.loading).toEqual(createWbLoading())
    expect(result.perfRegulatoryFactor).toBe(1.0)
    expect(result.aircraft.snapshotAt).toBe(now.toISOString())
    expect(result.createdAt).toBe(now.toISOString())
    expect(result.updatedAt).toBe(now.toISOString())
  })

  it('starts with an empty loading when the aircraft has no wb', () => {
    expect(DossierFactory.create(makeAircraft({ wb: undefined }), now).loading).toEqual(createWbLoading())
  })
})

describe('isDossier', () => {
  const valid = () => makeDossier() as unknown as Record<string, unknown>

  it('rejects perf inputs in the old shape', () => {
    const old = { surface: 'hard', windKt: 0, wind: null } as never
    expect(isDossier(makeDossier({ perfInputs: { LFPN: old } }))).toBe(false)
  })

  it('rejects the old perfRegulatory key and a factor below 1', () => {
    const { perfRegulatoryFactor, ...rest } = makeDossier()
    expect(isDossier({ ...rest, perfRegulatory: perfRegulatoryFactor })).toBe(false)
    expect(isDossier(makeDossier({ perfRegulatoryFactor: 0.5 }))).toBe(false)
  })

  it('accepts a dossier built by the factory', () => {
    expect(isDossier(makeDossier())).toBe(true)
  })

  it('rejects fuel inputs in the old shape (pilotFactor)', () => {
    const id = makeDossier().branches[0].id
    const rest: Record<string, unknown> = { ...createFuelInputs() }
    delete rest.pilotFactorPct
    expect(isDossier({ ...valid(), fuelInputs: { [id]: { ...rest, pilotFactor: 0 } } })).toBe(false)
  })

  it('rejects a loading in the old flat shape', () => {
    expect(isDossier(makeDossier({ loading: { Pilote: 80 } as never }))).toBe(false)
  })

  it('rejects an aircraft in the old format', () => {
    expect(isDossier({ ...valid(), aircraft: { id: 'x', name: 'F-OLD', snapshotAt: 'now' } })).toBe(false)
  })

  it('rejects a missing snapshotAt', () => {
    const aircraft: Record<string, unknown> = { ...makeDossier().aircraft }
    delete aircraft.snapshotAt
    expect(isDossier({ ...valid(), aircraft })).toBe(false)
  })

  it('rejects missing branches', () => {
    const dossier = valid()
    delete dossier.branches
    expect(isDossier(dossier)).toBe(false)
  })

  it('rejects a branch without segments', () => {
    const branch: Record<string, unknown> = { ...makeDossier().branches[0] }
    delete branch.segments
    expect(isDossier({ ...valid(), branches: [branch] })).toBe(false)
  })

  it('rejects a branch whose segment still has headingMag', () => {
    const old = { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 60, headingMag: 270, wind: { directionDeg: 250, speedKt: 15 } }
    const branch = { ...makeDossier().branches[0], aerodromes: [], segments: [old] }
    expect(isDossier({ ...valid(), branches: [branch] })).toBe(false)
  })

  it('rejects a branch in the old shape', () => {
    const oldBranch = {
      ...makeDossier().branches[0],
      aerodromes: [{ id: 'a1', identifier: 'LFPN', role: 'DEP' }],
      segments: [{ id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
    }
    expect(isDossier({ ...valid(), branches: [oldBranch] })).toBe(false)
  })

  it('rejects perfExtraAerodromes containing a number', () => {
    expect(isDossier({ ...valid(), perfExtraAerodromes: ['LFPG', 3] })).toBe(false)
  })

  it('rejects null', () => {
    expect(isDossier(null)).toBe(false)
  })
})

describe('duplicateDossier', () => {
  const now = new Date('2026-12-06T08:00:00Z')

  it('gives a new id, a suffixed name and fresh dates', () => {
    const original = makeDossier({ name: 'Mon vol' })
    const copy = duplicateDossier(original, now)
    expect(copy.id).not.toBe(original.id)
    expect(copy.name).toBe('Mon vol (copie)')
    expect(copy.createdAt).toBe(now.toISOString())
    expect(copy.updatedAt).toBe(now.toISOString())
  })

  it('leaves the original untouched', () => {
    const original = makeDossier({ name: 'Mon vol' })
    const snapshot = structuredClone(original)
    duplicateDossier(original, now)
    expect(original).toEqual(snapshot)
  })
})
