import { describe, it, expect } from 'vitest'
import { computeDossierTotals } from '@/lib/aviation/dossierTotals'
import type { FlightDossier, FlightBranch, FlightSegment, FuelInputs } from '@/types/dossier'
import type { AircraftRegime } from '@/types/aircraft'
import { makeAircraftSnapshot } from '@/__tests__/fixtures/aircraft'
import { makeDossier as makeBaseDossier } from '@/__tests__/fixtures/dossier'

function makeSegment(overrides: Partial<FlightSegment> = {}): FlightSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270, ...overrides }
}

function makeBranch(overrides: Partial<FlightBranch> = {}): FlightBranch {
  return { id: 'b1', label: 'Aller', aerodromes: [], segments: [makeSegment()], notes: '', ...overrides }
}

const REGIMES: AircraftRegime[] = [{ label: '75%', tasKt: 120, fuelBurnLH: 30 }]

function makeDossier(
  branches: FlightBranch[],
  fuelInputs: Record<string, FuelInputs> = {},
  regimes: AircraftRegime[] = REGIMES,
): FlightDossier {
  return {
    id: 'd-1', name: 'Test', date: '2026-07-19', departureTime: '',
    aircraft: makeAircraftSnapshot({ regimes }),
    branches,
    fuelInputs,
    loading: { dryKg: {}, fuelL: {} },
    perfRegulatoryFactor: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: '2026-07-19T00:00:00.000Z',
    updatedAt: '2026-07-19T00:00:00.000Z',
  }
}

describe('computeDossierTotals', () => {
  it('counts branches', () => {
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).branchCount).toBe(2)
  })

  it('sums ENROUTE distance across all branches', () => {
    const b1 = makeBranch({ id: 'b1', segments: [makeSegment({ distanceNm: 60 })] })
    const b2 = makeBranch({ id: 'b2', segments: [makeSegment({ distanceNm: 40 })] })
    const dossier = makeDossier([b1, b2])
    expect(computeDossierTotals(dossier).totalDistanceNm).toBe(100)
  })

  it('excludes ALTERNATE segments from distance', () => {
    const b1 = makeBranch({
      id: 'b1',
      segments: [makeSegment({ distanceNm: 60 }), makeSegment({ id: 's2', role: 'ALTERNATE', distanceNm: 30 })],
    })
    const dossier = makeDossier([b1])
    expect(computeDossierTotals(dossier).totalDistanceNm).toBe(60)
  })

  it('sums real flight time (raw + default taxi/landing) across branches using the default fuel inputs when unset', () => {
    // Per branch: 120nm/120kt*60 = 60min raw; +10 taxi +15 landing, factor 1.0, no extras -> 85min. Two branches -> 170min.
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).totalFlightTimeMin).toBeCloseTo(170, 1)
  })

  it('accounts for wind in flight time', () => {
    // cap 270, vent du 270 a 20kt -> GS = 100; 120nm/100kt*60 = 72min raw; +10+15 default -> 97min.
    const b1 = makeBranch({ segments: [makeSegment({ wind: { directionDeg: 270, speedKt: 20 } })] })
    const dossier = makeDossier([b1])
    expect(computeDossierTotals(dossier).totalFlightTimeMin).toBeCloseTo(97, 1)
  })

  it('sums required endurance (flight time + day reserve) across branches', () => {
    // Per branch: 85min flight (see above) + 0 alternate + 30min day reserve = 115min. Two branches -> 230min.
    const dossier = makeDossier([makeBranch({ id: 'b1' }), makeBranch({ id: 'b2' })])
    expect(computeDossierTotals(dossier).totalRequiredEnduranceMin).toBeCloseTo(230, 1)
  })

  it('applies a branch\'s own fuelInputs (pilot factor, extras, night reserve) instead of the default', () => {
    const b1 = makeBranch({ id: 'b1' })
    const fuelInputs: Record<string, FuelInputs> = {
      b1: {
        pilotFactorPct: 10, taxiMin: 5, landingMin: 5, alternateLandingMin: 15,
        extras: [{ id: 'e1', label: 'Attente', durationMin: 20 }],
        reserveMode: 'night',
      },
    }
    const dossier = makeDossier([b1], fuelInputs)
    // raw 60min; (60+5+5)*1.1 + 20 = 97min flight; +0 alternate +45min night reserve = 142min.
    const totals = computeDossierTotals(dossier)
    expect(totals.totalFlightTimeMin).toBeCloseTo(97, 1)
    expect(totals.totalRequiredEnduranceMin).toBeCloseTo(142, 1)
  })

  it('leaves the distance and the times absent for a new dossier (segment without distance)', () => {
    const totals = computeDossierTotals(makeBaseDossier())
    expect(totals.branchCount).toBe(1)
    expect(totals.totalDistanceNm).toBeUndefined()
    expect(totals.totalFlightTimeMin).toBeUndefined()
    expect(totals.totalRequiredEnduranceMin).toBeUndefined()
  })

  it('leaves the times absent but sums the distance when only a heading is missing', () => {
    const b1 = makeBranch({ id: 'b1', segments: [makeSegment({ distanceNm: 60 })] })
    const b2 = makeBranch({ id: 'b2', segments: [makeSegment({ distanceNm: 40, headingMagDeg: undefined })] })
    const totals = computeDossierTotals(makeDossier([b1, b2]))
    expect(totals.totalDistanceNm).toBe(100)
    expect(totals.totalFlightTimeMin).toBeUndefined()
    expect(totals.totalRequiredEnduranceMin).toBeUndefined()
  })

  it('returns zeros for a dossier with no branches', () => {
    const dossier = makeDossier([])
    expect(computeDossierTotals(dossier)).toEqual({
      branchCount: 0, totalDistanceNm: 0, totalFlightTimeMin: 0, totalRequiredEnduranceMin: 0,
    })
  })

  it('still sums the distance but leaves times absent when the aircraft has no regime', () => {
    const b1 = makeBranch({ id: 'b1', segments: [makeSegment({ distanceNm: 60 })] })
    const b2 = makeBranch({ id: 'b2', segments: [makeSegment({ distanceNm: 40 })] })
    const totals = computeDossierTotals(makeDossier([b1, b2], {}, []))
    expect(totals.branchCount).toBe(2)
    expect(totals.totalDistanceNm).toBe(100)
    expect(totals.totalFlightTimeMin).toBeUndefined()
    expect(totals.totalRequiredEnduranceMin).toBeUndefined()
  })
})
