import { describe, it, expect } from 'vitest'
import { pressureAltitude } from '@/lib/aviation/isa'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'
import { createTerrainPerfInputs } from '@/lib/perf'
import { perfConditions } from '@/features/dossier/perf/perfConditions'

describe('perfConditions', () => {
  it('defaults to the standard atmosphere and the aerodrome elevation', () => {
    const result = perfConditions(createTerrainPerfInputs(), makeAerodrome(), 800)
    expect(result.pressureAltitudeFt).toBe(pressureAltitude(538, 1013))
    expect(result.conditions).toMatchObject({ weightKg: 800, oatC: 15, headwindKt: 0, surfaceGrass: false })
    expect(result.missing).toBeUndefined()
  })

  it('keeps an entered 0 °C', () => {
    const result = perfConditions({ ...createTerrainPerfInputs(), oatC: 0 }, makeAerodrome(), 800)
    expect(result.conditions?.oatC).toBe(0)
  })

  it('uses the entered QNH and elevation over the defaults', () => {
    const inputs = { ...createTerrainPerfInputs(), qnhHpa: 1000, elevationFt: 100 }
    expect(perfConditions(inputs, makeAerodrome(), 800).pressureAltitudeFt).toBe(pressureAltitude(100, 1000))
  })

  it('has no conditions when the elevation is unknown, and computes once entered', () => {
    const unknown = perfConditions(createTerrainPerfInputs(), undefined, 800)
    expect(unknown.missing).toBe('elevation')
    expect(unknown.conditions).toBeUndefined()
    const known = perfConditions({ ...createTerrainPerfInputs(), elevationFt: 300 }, undefined, 800)
    expect(known.conditions).toBeDefined()
    expect(known.pressureAltitudeFt).toBe(pressureAltitude(300, 1013))
  })

  it('reports a missing weight but keeps the altitudes', () => {
    const result = perfConditions(createTerrainPerfInputs(), makeAerodrome(), undefined)
    expect(result.missing).toBe('weight')
    expect(result.conditions).toBeUndefined()
    expect(result.pressureAltitudeFt).toBeDefined()
    expect(result.densityAltitudeFt).toBeDefined()
  })

  it('reports the elevation before the weight when both are missing', () => {
    expect(perfConditions(createTerrainPerfInputs(), undefined, undefined).missing).toBe('elevation')
  })

  it('derives the headwind from the wind and the selected runway', () => {
    const inputs = { ...createTerrainPerfInputs(), wind: { directionDeg: 70, speedKt: 10 }, selectedRunway: '07L' }
    expect(perfConditions(inputs, makeAerodrome(), 800).conditions?.headwindKt).toBe(10)
  })
})
