import { describe, it, expect } from 'vitest'
import { headwindKt, crosswindKt } from '../../../src/lib/aviation/coordinates'

describe('headwindKt', () => {
  it('full headwind when wind aligns with runway', () => {
    expect(headwindKt({ directionDeg: 270, speedKt: 20 }, 270)).toBe(20)
  })
  it('full tailwind when wind is opposite', () => {
    expect(headwindKt({ directionDeg: 90, speedKt: 20 }, 270)).toBe(-20)
  })
  it('zero component when wind is 90° off', () => {
    expect(headwindKt({ directionDeg: 0, speedKt: 20 }, 270)).toBeCloseTo(0, 0)
  })
  it('partial headwind at 45°', () => {
    expect(headwindKt({ directionDeg: 225, speedKt: 20 }, 270)).toBeCloseTo(14, 0)
  })
  it('wraps correctly across 360°', () => {
    expect(headwindKt({ directionDeg: 350, speedKt: 15 }, 10)).toBeCloseTo(14, 0)
  })
})

describe('crosswindKt', () => {
  it('zero component when wind aligns with runway', () => {
    expect(crosswindKt({ directionDeg: 270, speedKt: 20 }, 270)).toBeCloseTo(0, 0)
  })
  it('full crosswind from the right at 90°', () => {
    expect(crosswindKt({ directionDeg: 0, speedKt: 20 }, 270)).toBeCloseTo(20, 0)
  })
  it('full crosswind from the left at -90°', () => {
    expect(crosswindKt({ directionDeg: 180, speedKt: 20 }, 270)).toBeCloseTo(-20, 0)
  })
  it('partial crosswind at 45°', () => {
    expect(crosswindKt({ directionDeg: 225, speedKt: 20 }, 270)).toBeCloseTo(-14, 0)
  })
})
