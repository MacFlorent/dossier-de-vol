import { describe, it, expect } from 'vitest'
import { isWind } from '@/lib/wind'

describe('isWind', () => {
  it('accepts a direction and a speed', () => {
    expect(isWind({ directionDeg: 270, speedKt: 15 })).toBe(true)
  })

  it('rejects null, a missing field and a non-numeric field', () => {
    expect(isWind(null)).toBe(false)
    expect(isWind({ directionDeg: 270 })).toBe(false)
    expect(isWind({ directionDeg: '270', speedKt: 15 })).toBe(false)
  })

  it('rejects non-finite numbers', () => {
    expect(isWind({ directionDeg: NaN, speedKt: 15 })).toBe(false)
  })
})
