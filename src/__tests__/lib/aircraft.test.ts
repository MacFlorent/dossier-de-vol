import { describe, expect, it } from 'vitest'
import { aircraftCruiseSummary, aircraftLabel, isAircraft, maxEnduranceMin, normalizeRegistration } from '@/lib/aircraft'
import { makeAircraft } from '@/__tests__/fixtures/aircraft'

describe('normalizeRegistration', () => {
  it('trims and uppercases', () => {
    expect(normalizeRegistration('  f-bpct ')).toBe('F-BPCT')
  })
})

describe('aircraftLabel', () => {
  it('joins registration and type', () => {
    expect(aircraftLabel({ registration: 'F-BPCT', type: 'DR400-120' })).toBe('F-BPCT · DR400-120')
  })
  it('handles an empty type', () => {
    expect(aircraftLabel({ registration: 'F-BPCT', type: '' })).toBe('F-BPCT')
  })
  it('handles an empty registration', () => {
    expect(aircraftLabel({ registration: '', type: 'DR400-120' })).toBe('DR400-120')
  })
  it('falls back when both are empty', () => {
    expect(aircraftLabel({ registration: '', type: '' })).toBe('Avion sans immatriculation')
  })
})

describe('maxEnduranceMin', () => {
  it('divides the total fuel capacity by the first regime fuel burn', () => {
    // 110 L / 25 L/h = 4.4 h
    expect(maxEnduranceMin(makeAircraft())).toBeCloseTo(264, 6)
  })
  it('is absent without wb, regime or fuel station', () => {
    expect(maxEnduranceMin(makeAircraft({ wb: undefined }))).toBeUndefined()
    expect(maxEnduranceMin(makeAircraft({ regimes: [] }))).toBeUndefined()
    const dryOnly = makeAircraft()
    dryOnly.wb!.stations = dryOnly.wb!.stations.filter((s) => s.kind === 'dry')
    expect(maxEnduranceMin(dryOnly)).toBeUndefined()
  })
})

describe('aircraftCruiseSummary', () => {
  it('shows speed and endurance', () => {
    expect(aircraftCruiseSummary(makeAircraft())).toBe('115 kt · 4h24 autonomie')
  })
  it('leaves out what is unknown', () => {
    expect(aircraftCruiseSummary(makeAircraft({ wb: undefined }))).toBe('115 kt')
    expect(aircraftCruiseSummary(makeAircraft({ regimes: [] }))).toBe('')
  })
})

describe('isAircraft', () => {
  it('accepts a complete aircraft', () => {
    expect(isAircraft(makeAircraft())).toBe(true)
  })

  it('accepts a minimal aircraft and extra keys', () => {
    expect(isAircraft({ id: 'a', registration: '', type: '', regimes: [] })).toBe(true)
    expect(isAircraft({ ...makeAircraft(), snapshotAt: '2026-12-03' })).toBe(true)
  })

  it('rejects null and non-objects', () => {
    expect(isAircraft(null)).toBe(false)
    expect(isAircraft('F-BPCT')).toBe(false)
  })

  it('rejects the old format', () => {
    expect(
      isAircraft({
        id: 'a',
        name: 'DR400',
        registration: 'F-BPCT',
        characteristics: { cruiseSpeedKt: 115 },
        massBalance: {},
        performance: {},
      }),
    ).toBe(false)
  })

  it('rejects a regime without tasKt', () => {
    const a = makeAircraft({ regimes: [{ label: 'x', fuelBurnLH: 25 } as never] })
    expect(isAircraft(a)).toBe(false)
  })

  it('rejects a non-finite number', () => {
    const a = makeAircraft({ regimes: [{ label: 'x', tasKt: NaN, fuelBurnLH: 25 }] })
    expect(isAircraft(a)).toBe(false)
  })

  it('rejects a fuel station without capacityL', () => {
    const a = makeAircraft()
    a.wb!.stations = [{ name: 'Carburant', armMm: 1100, kind: 'fuel' } as never]
    expect(isAircraft(a)).toBe(false)
  })

  it('rejects an empty weight point without armMm', () => {
    const a = makeAircraft()
    a.wb!.emptyWeightPoint = { weightKg: 615 } as never
    expect(isAircraft(a)).toBe(false)
  })

  it('rejects an envelope point given as a tuple', () => {
    const a = makeAircraft()
    a.wb!.envelopePoints = [[440, 310]] as never
    expect(isAircraft(a)).toBe(false)
  })

  it('rejects a takeoff table without valuesM', () => {
    const a = makeAircraft()
    const table: Record<string, unknown> = { ...a.performance!.takeoff }
    delete table.valuesM
    a.performance = { takeoff: table as never }
    expect(isAircraft(a)).toBe(false)
  })
})
