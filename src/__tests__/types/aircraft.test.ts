import { describe, expect, it } from 'vitest'
import { AircraftFactory } from '@/types/aircraft'

describe('AircraftFactory.empty', () => {
  it('returns an aircraft without wb nor performance keys', () => {
    const a = AircraftFactory.empty()
    expect(a).toEqual({ id: expect.any(String), registration: '', type: '', regimes: [] })
    expect('wb' in a).toBe(false)
    expect('performance' in a).toBe(false)
  })

  it('generates a different id on each call', () => {
    expect(AircraftFactory.empty().id).not.toBe(AircraftFactory.empty().id)
  })
})

describe('AircraftFactory.fromObject', () => {
  it('fills the missing fields', () => {
    const a = AircraftFactory.fromObject({ registration: 'F-BPCT' })
    expect(a.registration).toBe('F-BPCT')
    expect(a.type).toBe('')
    expect(a.regimes).toEqual([])
    expect(a.id).toEqual(expect.any(String))
  })

  it('keeps a provided id', () => {
    expect(AircraftFactory.fromObject({ id: 'x' }).id).toBe('x')
  })

  it('keeps provided wb and performance as is', () => {
    const wb = { emptyWeightPoint: { weightKg: 600, armMm: 300 }, envelopePoints: [], stations: [] }
    const performance = {}
    const a = AircraftFactory.fromObject({ wb, performance })
    expect(a.wb).toBe(wb)
    expect(a.performance).toBe(performance)
  })

  it('does not copy unknown keys', () => {
    const a = AircraftFactory.fromObject({ name: 'DR400' } as never)
    expect('name' in a).toBe(false)
  })
})
