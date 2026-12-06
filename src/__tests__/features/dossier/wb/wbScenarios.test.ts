import { describe, it, expect } from 'vitest'
import { computeWbScenarios, wbStatus } from '@/features/dossier/wb/wbScenarios'
import { computeWB } from '@/lib/aviation/wbCalc'
import type { AircraftWb } from '@/types/aircraft'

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
const LOADING = { dryKg: { Pilote: 80 }, fuelL: { Carburant: 50 } }

describe('computeWbScenarios', () => {
  it('computes zero fuel, current and full fuel with the same dry loads', () => {
    const s = computeWbScenarios(WB, LOADING)
    expect(s.zeroFuel).toEqual(computeWB(WB, { dryKg: { Pilote: 80 }, fuelL: {} }))
    expect(s.current).toEqual(computeWB(WB, LOADING))
    expect(s.fullFuel).toEqual(computeWB(WB, { dryKg: { Pilote: 80 }, fuelL: { Carburant: 100 } }))
    expect(s.zeroFuel.totalWeightKg).toBeCloseTo(680)
    expect(s.current.totalWeightKg).toBeCloseTo(716)
    expect(s.fullFuel.totalWeightKg).toBeCloseTo(752)
  })
})

describe('wbStatus', () => {
  it('is OK when every scenario is in the envelope', () => {
    expect(wbStatus(computeWbScenarios(WB, LOADING))).toEqual({ variant: 'success', label: 'OK' })
  })

  it('is HORS LIMITE when full fuel leaves the envelope', () => {
    const tight: AircraftWb = {
      ...WB,
      envelopePoints: [
        { weightKg: 600, armMm: 700 }, { weightKg: 740, armMm: 700 },
        { weightKg: 740, armMm: 900 }, { weightKg: 600, armMm: 900 },
      ],
    }
    const s = computeWbScenarios(tight, LOADING)
    expect(s.current.inEnvelope).toBe(true)
    expect(s.fullFuel.inEnvelope).toBe(false)
    expect(wbStatus(s)).toEqual({ variant: 'error', label: 'HORS LIMITE' })
  })
})
