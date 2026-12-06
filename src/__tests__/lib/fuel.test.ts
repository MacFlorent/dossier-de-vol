import { describe, it, expect } from 'vitest'
import { branchFuelInputs, createFuelExtra, createFuelInputs, isFuelInputs, syncFuelInputs } from '@/lib/fuel'
import { createBranch } from '@/lib/branch'

describe('createFuelInputs', () => {
  it('has the business defaults', () => {
    expect(createFuelInputs()).toEqual({
      pilotFactorPct: 0, taxiMin: 10, landingMin: 15, alternateLandingMin: 15, extras: [], reserveMode: 'day',
    })
  })

  it('returns fresh objects and arrays on each call', () => {
    const a = createFuelInputs()
    const b = createFuelInputs()
    expect(a).not.toBe(b)
    expect(a.extras).not.toBe(b.extras)
  })
})

describe('createFuelExtra', () => {
  it('has an empty label, 15 min and a unique id', () => {
    const a = createFuelExtra()
    const b = createFuelExtra()
    expect(a.label).toBe('')
    expect(a.durationMin).toBe(15)
    expect(a.id).toBeTruthy()
    expect(a.id).not.toBe(b.id)
  })
})

describe('isFuelInputs', () => {
  it('accepts the defaults', () => {
    expect(isFuelInputs(createFuelInputs())).toBe(true)
  })

  it('accepts an extra phase and night reserve', () => {
    expect(isFuelInputs({
      ...createFuelInputs(),
      extras: [{ id: 'e1', label: 'Attente', durationMin: 5 }],
      reserveMode: 'night',
    })).toBe(true)
  })

  it('rejects the old shape without pilotFactorPct', () => {
    const rest: Record<string, unknown> = { ...createFuelInputs() }
    delete rest.pilotFactorPct
    expect(isFuelInputs({ ...rest, pilotFactor: 0 })).toBe(false)
  })

  it.each([
    ['string taxiMin', { taxiMin: '10' }],
    ['infinite taxiMin', { taxiMin: Infinity }],
    ['NaN taxiMin', { taxiMin: NaN }],
    ['negative landingMin', { landingMin: -1 }],
    ['negative pilotFactorPct', { pilotFactorPct: -10 }],
    ['unknown reserveMode', { reserveMode: 'dusk' }],
    ['null extras', { extras: null }],
    ['null extra entry', { extras: [null] }],
    ['extra without id', { extras: [{ label: 'x', durationMin: 5 }] }],
    ['extra with negative duration', { extras: [{ id: 'e', label: 'x', durationMin: -5 }] }],
    ['extra with numeric label', { extras: [{ id: 'e', label: 3, durationMin: 5 }] }],
  ])('rejects %s', (_name, patch) => {
    expect(isFuelInputs({ ...createFuelInputs(), ...patch })).toBe(false)
  })

  it('rejects an object without reserveMode', () => {
    const rest: Record<string, unknown> = { ...createFuelInputs() }
    delete rest.reserveMode
    expect(isFuelInputs(rest)).toBe(false)
  })

  it('rejects null', () => {
    expect(isFuelInputs(null)).toBe(false)
  })
})

describe('syncFuelInputs', () => {
  it('keeps existing entries by reference, creates defaults for new branches, drops removed ones', () => {
    const b1 = createBranch('Aller')
    const b2 = createBranch('Retour')
    const b3 = createBranch('Autre')
    const fi1 = { ...createFuelInputs(), taxiMin: 20 }
    const fi2 = createFuelInputs()
    const result = syncFuelInputs([b1, b3], { [b1.id]: fi1, [b2.id]: fi2 })
    expect(result).toEqual({ [b1.id]: fi1, [b3.id]: createFuelInputs() })
    expect(result[b1.id]).toBe(fi1)
    expect(b2.id in result).toBe(false)
  })
})

describe('branchFuelInputs', () => {
  it('returns the existing entry as is', () => {
    const fi = { ...createFuelInputs(), taxiMin: 20 }
    expect(branchFuelInputs({ b1: fi }, 'b1')).toBe(fi)
  })

  it('gives the defaults for an absent id', () => {
    expect(branchFuelInputs({}, 'b1')).toEqual(createFuelInputs())
  })

  it('looks up own properties only', () => {
    expect(branchFuelInputs({}, '__proto__')).toEqual(createFuelInputs())
  })
})
