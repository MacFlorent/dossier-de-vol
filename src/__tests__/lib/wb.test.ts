import { describe, expect, it } from 'vitest'
import { createWbLoading, envelopeMaxWeightKg, isWbLoading, retainWbLoading, stationLoad } from '@/lib/wb'
import type { AircraftWb } from '@/types/aircraft'

const wb: AircraftWb = {
  emptyWeightPoint: { weightKg: 600, armMm: 800 },
  stations: [
    { name: 'Pilote', armMm: 700, kind: 'dry' },
    { name: 'Principal', armMm: 1000, kind: 'fuel', capacityL: 100 },
  ],
  envelopePoints: [
    { weightKg: 600, armMm: 700 }, { weightKg: 900, armMm: 700 },
    { weightKg: 900, armMm: 900 }, { weightKg: 600, armMm: 900 },
  ],
}

describe('createWbLoading', () => {
  it('is empty: a station absent from the loading is an empty station', () => {
    expect(createWbLoading()).toEqual({ dryKg: {}, fuelL: {} })
  })

  it('returns a distinct object on each call', () => {
    const a = createWbLoading()
    const b = createWbLoading()
    expect(a).not.toBe(b)
    expect(a.dryKg).not.toBe(b.dryKg)
    expect(a.fuelL).not.toBe(b.fuelL)
  })
})

describe('isWbLoading', () => {
  it('accepts a loading with both records', () => {
    expect(isWbLoading({ dryKg: { Pilote: 80 }, fuelL: { Principal: 60 } })).toBe(true)
    expect(isWbLoading(createWbLoading())).toBe(true)
  })

  it.each([
    ['the old flat shape', { Pilote: 80 }],
    ['null', null],
    ['a missing fuelL', { dryKg: {} }],
    ['a string weight', { dryKg: { Pilote: '80' }, fuelL: {} }],
    ['a negative weight', { dryKg: { Pilote: -1 }, fuelL: {} }],
    ['an infinite volume', { dryKg: {}, fuelL: { Principal: Infinity } }],
    ['a NaN weight', { dryKg: { Pilote: NaN }, fuelL: {} }],
  ])('rejects %s', (_name, value) => {
    expect(isWbLoading(value)).toBe(false)
  })
})

describe('retainWbLoading', () => {
  it('keeps the stations that still exist with the same kind, drops the others', () => {
    const loading = { dryKg: { Pilote: 80, Ancien: 10, Principal: 5 }, fuelL: { Principal: 60, Pilote: 3 } }
    expect(retainWbLoading(loading, wb)).toEqual({ dryKg: { Pilote: 80 }, fuelL: { Principal: 60 } })
  })

  it('gives an empty loading when the aircraft has no wb', () => {
    expect(retainWbLoading({ dryKg: { Pilote: 80 }, fuelL: {} }, undefined)).toEqual(createWbLoading())
  })
})

describe('envelopeMaxWeightKg', () => {
  it('is the highest weight of the envelope', () => {
    expect(envelopeMaxWeightKg(wb)).toBe(900)
  })

  it('is undefined for an empty envelope', () => {
    expect(envelopeMaxWeightKg({ ...wb, envelopePoints: [] })).toBeUndefined()
  })
})

describe('stationLoad', () => {
  it('reads own properties only: an inherited member is not a load', () => {
    expect(stationLoad({}, 'constructor')).toBeUndefined()
    expect(stationLoad({ Pilote: 75 }, 'Pilote')).toBe(75)
    expect(stationLoad({ Pilote: 75 }, 'Passager')).toBeUndefined()
  })
})

describe('retainWbLoading with a station named like an Object.prototype member', () => {
  it('keeps nothing from an empty loading', () => {
    const odd: AircraftWb = { ...wb, stations: [{ name: 'constructor', armMm: 700, kind: 'dry' }] }
    expect(retainWbLoading({ dryKg: {}, fuelL: {} }, odd)).toEqual({ dryKg: {}, fuelL: {} })
  })
})
