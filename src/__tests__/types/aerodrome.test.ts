import { describe, expect, it } from 'vitest'
import { AerodromeFactory } from '@/types/aerodrome'

describe('AerodromeFactory.empty', () => {
  it('returns a normalized aerodrome without position nor elevation keys', () => {
    const a = AerodromeFactory.empty('lfpn ')
    expect(a).toEqual({
      icao: 'LFPN',
      name: '',
      runways: [],
      frequencies: [],
      updatedAt: expect.any(String),
    })
    expect('position' in a).toBe(false)
    expect('elevationFt' in a).toBe(false)
    expect(new Date(a.updatedAt).toISOString()).toBe(a.updatedAt)
  })
})

describe('AerodromeFactory.fromObject', () => {
  it('fills the arrays and normalizes the icao', () => {
    const a = AerodromeFactory.fromObject({ icao: ' lfpn' })
    expect(a.icao).toBe('LFPN')
    expect(a.name).toBe('')
    expect(a.runways).toEqual([])
    expect(a.frequencies).toEqual([])
    expect(a.updatedAt).toEqual(expect.any(String))
  })

  it('keeps provided fields', () => {
    const position = { latDeg: 48, lonDeg: 2 }
    const a = AerodromeFactory.fromObject({
      icao: 'LFPN',
      name: 'Toussus',
      position,
      elevationFt: 538,
      updatedAt: '2026-01-01T00:00:00.000Z',
    })
    expect(a.position).toBe(position)
    expect(a.elevationFt).toBe(538)
    expect(a.updatedAt).toBe('2026-01-01T00:00:00.000Z')
  })

  it('does not copy unknown keys', () => {
    const a = AerodromeFactory.fromObject({ icao: 'LFPN', lat: 48 } as never)
    expect('lat' in a).toBe(false)
    expect('position' in a).toBe(false)
  })
})
