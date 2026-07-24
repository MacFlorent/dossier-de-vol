import { describe, it, expect } from 'vitest'
import { pointToWind, windToPoint } from '../../lib/aviation/windDial'

describe('pointToWind', () => {
  it('maps a point straight up to due north at max speed', () => {
    expect(pointToWind(0, -80, 80, 30)).toEqual({ directionDeg: 0, speedKt: 30 })
  })

  it('maps a point to the right to due east', () => {
    expect(pointToWind(80, 0, 80, 30)).toEqual({ directionDeg: 90, speedKt: 30 })
  })

  it('maps a point straight down to due south', () => {
    expect(pointToWind(0, 80, 80, 30)).toEqual({ directionDeg: 180, speedKt: 30 })
  })

  it('maps a point to the left to due west', () => {
    expect(pointToWind(-80, 0, 80, 30)).toEqual({ directionDeg: 270, speedKt: 30 })
  })

  it('scales distance to speed proportionally', () => {
    expect(pointToWind(0, -40, 80, 30).speedKt).toBe(15)
  })

  it('caps speed at maxSpeedKt when the point is beyond the radius', () => {
    expect(pointToWind(0, -500, 80, 30).speedKt).toBe(30)
  })

  it('returns speedKt 0 at the exact center regardless of direction', () => {
    expect(pointToWind(0, 0, 80, 30).speedKt).toBe(0)
  })

  it('wraps a point just west of due north to 0°, not 360°', () => {
    expect(pointToWind(-0.5236, -100, 100, 30).directionDeg).toBe(0)
  })
})

describe('windToPoint', () => {
  it('is the inverse of pointToWind for due north at max speed', () => {
    const point = windToPoint({ directionDeg: 0, speedKt: 30 }, 80, 30)
    expect(point.x).toBeCloseTo(0, 5)
    expect(point.y).toBeCloseTo(-80, 5)
  })

  it('is the inverse of pointToWind for due east at half speed', () => {
    const point = windToPoint({ directionDeg: 90, speedKt: 15 }, 80, 30)
    expect(point.x).toBeCloseTo(40, 5)
    expect(point.y).toBeCloseTo(0, 5)
  })

  it('caps distance at radiusPx when speedKt exceeds maxSpeedKt', () => {
    const point = windToPoint({ directionDeg: 90, speedKt: 999 }, 80, 30)
    expect(point.x).toBeCloseTo(80, 5)
  })
})
