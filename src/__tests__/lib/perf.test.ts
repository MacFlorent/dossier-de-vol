import { describe, it, expect } from 'vitest'
import {
  applyRunway, bestRunway, createTerrainPerfInputs, headwindForPerfKt, isTerrainPerfInputs,
} from '@/lib/perf'
import type { Runway } from '@/types/aerodrome'

const rwy09: Runway = { ident: '09', headingMagDeg: 90, surface: 'hard', lengthFt: 3000, todaM: 950, ldaM: 850 }
const rwy27: Runway = { ident: '27', headingMagDeg: 270, surface: 'grass', todaM: 900 }
const wind = { directionDeg: 270, speedKt: 15 }

describe('createTerrainPerfInputs', () => {
  it('is a hard surface with nothing else', () => {
    expect(createTerrainPerfInputs()).toEqual({ surface: 'hard' })
  })
})

describe('isTerrainPerfInputs', () => {
  it('accepts the minimal and the full inputs', () => {
    expect(isTerrainPerfInputs({ surface: 'hard' })).toBe(true)
    expect(isTerrainPerfInputs({
      surface: 'grass', wind, selectedRunway: '27', todaM: 900, ldaM: 800,
      elevationFt: 538, qnhHpa: 1020, oatC: -5, manualHeadwindKt: -3,
    })).toBe(true)
  })

  it('refuses the old shape and bad values', () => {
    expect(isTerrainPerfInputs({ surface: 'hard', windKt: 0, wind: null })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'gravel' })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'hard', toda: 900 })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'hard', qnhHpa: '1013' })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'hard', oatC: NaN })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'hard', selectedRunway: 27 })).toBe(false)
    expect(isTerrainPerfInputs({ surface: 'hard', wind: { directionDeg: 'a', speedKt: 1 } })).toBe(false)
    expect(isTerrainPerfInputs(null)).toBe(false)
  })
})

describe('headwindForPerfKt', () => {
  const runways = [rwy09, rwy27]

  it('is the component along the selected runway', () => {
    expect(headwindForPerfKt({ surface: 'hard', wind, selectedRunway: '27' }, runways)).toBe(15)
    expect(headwindForPerfKt({ surface: 'hard', wind, selectedRunway: '09' }, runways)).toBe(-15)
  })

  it('is 0 without wind, without selection or with an unknown runway', () => {
    expect(headwindForPerfKt({ surface: 'hard', selectedRunway: '27' }, runways)).toBe(0)
    expect(headwindForPerfKt({ surface: 'hard', wind }, runways)).toBe(0)
    expect(headwindForPerfKt({ surface: 'hard', wind, selectedRunway: '18' }, runways)).toBe(0)
  })

  it('uses the manual headwind only when no runway is known', () => {
    expect(headwindForPerfKt({ surface: 'hard', manualHeadwindKt: -5 }, [])).toBe(-5)
    expect(headwindForPerfKt({ surface: 'hard' }, [])).toBe(0)
    expect(headwindForPerfKt({ surface: 'hard', manualHeadwindKt: -5 }, runways)).toBe(0)
  })
})

describe('applyRunway', () => {
  it('copies surface and distances, keeps the rest', () => {
    const out = applyRunway({ surface: 'hard', wind, qnhHpa: 1020 }, rwy09)
    expect(out).toEqual({ surface: 'hard', wind, qnhHpa: 1020, selectedRunway: '09', todaM: 950, ldaM: 850 })
  })

  it('removes a distance the runway does not have', () => {
    const out = applyRunway({ surface: 'hard', todaM: 1, ldaM: 800 }, rwy27)
    expect(out).toEqual({ surface: 'grass', selectedRunway: '27', todaM: 900 })
    expect('ldaM' in out).toBe(false)
  })
})

describe('bestRunway', () => {
  it('picks the runway with the best headwind', () => {
    expect(bestRunway([rwy09, rwy27], wind).ident).toBe('27')
    expect(bestRunway([rwy09, rwy27], { directionDeg: 90, speedKt: 10 }).ident).toBe('09')
  })
})
