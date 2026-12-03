import { TEMPLATES, createFromTemplate } from '@/features/aircraft/templates'
import { isAircraft } from '@/lib/aircraft'
import { validatePerformanceTable } from '@/lib/aviation/perfTableValidation'

describe('TEMPLATES', () => {
  it('lists the three aircraft templates and ignores other resource files', () => {
    expect(TEMPLATES.map((t) => t.key).sort()).toEqual(['dr221', 'dr42', 'dr48'])
  })

  it('uses the aircraft type as label', () => {
    expect(TEMPLATES.find((t) => t.key === 'dr221')?.label).toBe('DR221')
  })

  it.each(['dr221', 'dr42', 'dr48'])('%s is a valid aircraft with valid performance tables', (key) => {
    const aircraft = createFromTemplate(key)
    expect(aircraft).toBeDefined()
    expect(isAircraft(aircraft)).toBe(true)
    expect(aircraft?.registration).toBe('')
    for (const table of [aircraft?.performance?.takeoff, aircraft?.performance?.landing]) {
      expect(table).toBeDefined()
      expect(validatePerformanceTable(table).errors).toEqual([])
    }
  })

  it('gives a new id on each call and undefined for an unknown key', () => {
    expect(createFromTemplate('dr221')?.id).not.toBe(createFromTemplate('dr221')?.id)
    expect(createFromTemplate('nope')).toBeUndefined()
  })
})

describe('template values are unchanged by the format conversion', () => {
  it('DR221', () => {
    const a = createFromTemplate('dr221')!
    expect(a.type).toBe('DR221')
    expect(a.wb?.emptyWeightPoint).toEqual({ weightKg: 521, armMm: 330 })
    expect(a.regimes[0]).toEqual({ label: '75% puissance', tasKt: 115, fuelBurnLH: 25 })
    expect(a.wb?.stations.find((s) => s.name === 'Carburant')).toEqual({
      name: 'Carburant',
      armMm: 1120,
      kind: 'fuel',
      capacityL: 110,
    })
    expect(a.wb?.envelopePoints[0]).toEqual({ weightKg: 440, armMm: 310 })
    expect(a.performance?.takeoff?.valuesM[0][0][0]).toBe(440)
    expect(a.performance?.takeoff?.grassValuesM?.[0][0][0]).toBe(520)
    expect(a.performance?.takeoff?.weightCorrection).toBe('quadratic')
    expect(a.performance?.takeoff?.referenceWeightKg).toBe(840)
    expect(a.performance?.takeoff?.weightCorrectionDivisorKg).toBe(830)
  })

  it('DR42', () => {
    const a = createFromTemplate('dr42')!
    expect(a.wb?.emptyWeightPoint.weightKg).toBe(569)
    expect(a.performance?.takeoff?.valuesM[0][0][0]).toBe(285)
    expect(a.performance?.landing?.valuesM[0][0][0]).toBe(365)
  })

  it('DR48', () => {
    const a = createFromTemplate('dr48')!
    expect(a.wb?.emptyWeightPoint.weightKg).toBe(634)
    expect(a.performance?.takeoff?.valuesM[0][0][0]).toBe(360)
    expect(a.performance?.landing?.valuesM[0][0][0]).toBe(425)
  })
})
