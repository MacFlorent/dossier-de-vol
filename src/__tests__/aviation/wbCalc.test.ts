import { computeWB, totalFuelCapacityL } from '../../lib/aviation/wbCalc'
import type { AircraftWb } from '@/types/aircraft'

const wb: AircraftWb = {
  emptyWeightPoint: { weightKg: 615, armMm: 345 },
  stations: [
    { name: 'Pilote', armMm: 375, kind: 'dry' },
    { name: 'Passager', armMm: 505, kind: 'dry' },
    { name: 'Carburant', armMm: 350, kind: 'fuel', capacityL: 100 },
  ],
  envelopePoints: [
    { weightKg: 615, armMm: 295 }, { weightKg: 615, armMm: 430 }, { weightKg: 880, armMm: 430 },
    { weightKg: 1000, armMm: 425 }, { weightKg: 1000, armMm: 360 }, { weightKg: 880, armMm: 295 },
  ],
}

const L = (dryKg: Record<string, number> = {}, fuelL: Record<string, number> = {}) => ({ dryKg, fuelL })

describe('computeWB', () => {
  it('ignores an inherited Object.prototype member for a station named like it', () => {
    const odd: AircraftWb = { ...wb, stations: [{ name: 'constructor', armMm: 375, kind: 'dry' }] }
    const result = computeWB(odd, L())
    expect(result.totalWeightKg).toBe(615)
  })

  it('counts a station absent from the loading for 0', () => {
    const result = computeWB(wb, L({ Pilote: 75 }))
    expect(result.totalWeightKg).toBe(615 + 75)
    expect(result.totalMomentKgMm).toBeCloseTo(615 * 345 + 75 * 375, 0)
  })

  it('computes correct totals with no loading (empty aircraft)', () => {
    const result = computeWB(wb, L())
    expect(result.totalWeightKg).toBe(615)
    expect(result.totalMomentKgMm).toBe(615 * 345)
    expect(result.cgMm).toBe(345)
  })

  it('computes correct totals with nominal loading (pilot only)', () => {
    const result = computeWB(wb, L({ Pilote: 75 }))
    const expectedWeight = 615 + 75
    const expectedMoment = 615 * 345 + 75 * 375
    expect(result.totalWeightKg).toBe(expectedWeight)
    expect(result.totalMomentKgMm).toBeCloseTo(expectedMoment, 0)
    expect(result.cgMm).toBeCloseTo(expectedMoment / expectedWeight, 1)
  })

  it('empty aircraft CG is within envelope', () => {
    const result = computeWB(wb, L())
    expect(result.inEnvelope).toBe(true)
  })

  it('nominal loading is within envelope', () => {
    const result = computeWB(wb, L({ Pilote: 75 }))
    expect(result.inEnvelope).toBe(true)
  })

  it('accumulates multiple station weights', () => {
    // Carburant is fuel: 60 L × 0.72 kg/L = 43.2 kg
    const result = computeWB(wb, L({ Pilote: 75, Passager: 80 }, { Carburant: 60 }))
    const expectedWeight = 615 + 75 + 80 + 43.2
    const expectedMoment = 615 * 345 + 75 * 375 + 80 * 505 + 43.2 * 350
    expect(result.totalWeightKg).toBeCloseTo(expectedWeight, 1)
    expect(result.totalMomentKgMm).toBeCloseTo(expectedMoment, 0)
    expect(result.cgMm).toBeCloseTo(expectedMoment / expectedWeight, 1)
  })

  it('ignores unknown station names', () => {
    const result = computeWB(wb, L({ UnknownStation: 100 }))
    // Unknown station is not in wb.stations so it gets no arm — totalWeightKg should still be correct
    // Actually computeWB only iterates wb.stations, so unknown keys are ignored
    expect(result.totalWeightKg).toBe(615)
  })

  it('fuel station: converts litres to kg using default density (0.72)', () => {
    // 50 L × 0.72 = 36 kg
    const result = computeWB(wb, L({}, { Carburant: 50 }))
    const expectedWeight = 615 + 36
    const expectedMoment = 615 * 345 + 36 * 350
    expect(result.totalWeightKg).toBeCloseTo(expectedWeight, 1)
    expect(result.totalMomentKgMm).toBeCloseTo(expectedMoment, 0)
  })

  it('dry station: uses kg directly', () => {
    const result = computeWB(wb, L({ Pilote: 80 }))
    expect(result.totalWeightKg).toBeCloseTo(615 + 80, 1)
  })

  it('custom fuelDensity is applied to fuel stations', () => {
    // density 0.80 kg/L: 50 L → 40 kg
    const result = computeWB(wb, L({}, { Carburant: 50 }), 0.80)
    expect(result.totalWeightKg).toBeCloseTo(615 + 40, 1)
  })
})

describe('totalFuelCapacityL', () => {
  it('sums capacityL across all fuel stations', () => {
    const wb: AircraftWb = {
      emptyWeightPoint: { weightKg: 615, armMm: 345 },
      stations: [
        { name: 'Pilote', armMm: 375, kind: 'dry' },
        { name: 'Avant', armMm: 100, kind: 'fuel', capacityL: 80 },
        { name: 'Arrière', armMm: 1120, kind: 'fuel', capacityL: 110 },
      ],
      envelopePoints: [],
    }
    expect(totalFuelCapacityL(wb)).toBe(190)
  })

  it('returns 0 when there are no fuel stations', () => {
    const wb: AircraftWb = {
      emptyWeightPoint: { weightKg: 615, armMm: 345 },
      stations: [{ name: 'Pilote', armMm: 375, kind: 'dry' }],
      envelopePoints: [],
    }
    expect(totalFuelCapacityL(wb)).toBe(0)
  })
})
