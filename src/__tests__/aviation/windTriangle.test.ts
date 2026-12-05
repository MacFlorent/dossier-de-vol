import { solveWindTriangle, computeSegmentWind, computeSegmentTiming } from '../../lib/aviation/windTriangle'
import type { CompleteSegment } from '@/types/dossier'

function makeSegment(overrides: Partial<CompleteSegment> = {}): CompleteSegment {
  return { id: 's1', role: 'ENROUTE', name: 'Vol', distanceNm: 120, headingMagDeg: 270, ...overrides }
}

describe('solveWindTriangle', () => {
  it('no wind: wca=0, gs=tas, th=tc', () => {
    const r = solveWindTriangle(90, 100, { directionDeg: 0, speedKt: 0 })
    expect(r.wca).toBeCloseTo(0, 5)
    expect(r.gs).toBe(100)
    expect(r.th).toBeCloseTo(90, 0)
  })

  it('direct headwind: gs ≈ tas - windSpeed', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 0, speedKt: 20 })
    expect(r.gs).toBeCloseTo(80, 0)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('direct tailwind: gs ≈ tas + windSpeed', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 180, speedKt: 20 })
    expect(r.gs).toBeCloseTo(120, 0)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('crosswind from right: wca > 0', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 90, speedKt: 20 })
    expect(r.wca).toBeGreaterThan(0)
  })

  it('wca is negative for wind from left', () => {
    const r = solveWindTriangle(0, 100, { directionDeg: 270, speedKt: 20 })
    expect(r.wca).toBeLessThan(0)
  })
})

describe('computeSegmentWind', () => {
  it('no wind (speed=0): gs=TAS, wca=0', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 0, speedKt: 0 })
    expect(r.gs).toBe(120)
    expect(r.wca).toBe(0)
  })

  it('direct headwind reduces GS', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 270, speedKt: 20 })
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('direct tailwind increases GS', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 90, speedKt: 20 })
    expect(r.gs).toBeCloseTo(140, 1)
    expect(r.wca).toBeCloseTo(0, 1)
  })

  it('crosswind from right gives positive WCA', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 0, speedKt: 20 })
    expect(r.wca).toBeGreaterThan(0)
  })

  it('crosswind from left gives negative WCA', () => {
    const r = computeSegmentWind(270, 120, { directionDeg: 180, speedKt: 20 })
    expect(r.wca).toBeLessThan(0)
  })

  it('GS can be negative with extreme headwind', () => {
    const r = computeSegmentWind(270, 20, { directionDeg: 270, speedKt: 30 })
    expect(r.gs).toBeLessThan(0)
  })

  it('pure crosswind: no headwind component', () => {
    const r = computeSegmentWind(0, 100, { directionDeg: 90, speedKt: 10 })
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.wca).not.toBe(0)
  })
})

describe('computeSegmentTiming', () => {
  it('no wind: gs=tas, wca=0, timeMin = distanceNm / tas * 60', () => {
    const r = computeSegmentTiming(makeSegment({ distanceNm: 120 }), 120)
    expect(r.gs).toBe(120)
    expect(r.wca).toBe(0)
    expect(r.timeMin).toBeCloseTo(60, 1)
  })

  it('with wind: delegates to computeSegmentWind for gs/wca', () => {
    const seg = makeSegment({ distanceNm: 120, headingMagDeg: 270, wind: { directionDeg: 270, speedKt: 20 } })
    const r = computeSegmentTiming(seg, 120)
    expect(r.gs).toBeCloseTo(100, 1)
    expect(r.timeMin).toBeCloseTo(72, 1)
  })

  it('timeMin is Infinity when gs is exactly 0', () => {
    const seg = makeSegment({ headingMagDeg: 270, wind: { directionDeg: 270, speedKt: 120 } })
    const r = computeSegmentTiming(seg, 120)
    expect(r.gs).toBe(0)
    expect(r.timeMin).toBe(Infinity)
  })
})
