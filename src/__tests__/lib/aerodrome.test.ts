import { describe, expect, it } from 'vitest'
import { isAerodrome, normalizeIcao } from '@/lib/aerodrome'
import type { Aerodrome } from '@/types/aerodrome'
import { makeAerodrome } from '@/__tests__/fixtures/aerodrome'

describe('normalizeIcao', () => {
  it('trims and uppercases', () => {
    expect(normalizeIcao(' lfpn')).toBe('LFPN')
  })

  it('removes inner spaces', () => {
    expect(normalizeIcao('lf pn ')).toBe('LFPN')
  })
})

describe('isAerodrome', () => {
  it('accepts a complete aerodrome', () => {
    expect(isAerodrome(makeAerodrome())).toBe(true)
  })

  it('accepts an aerodrome without position, elevation nor runway length', () => {
    const a = { icao: 'LFXX', name: '', runways: [{ ident: '09', headingMagDeg: 90, surface: 'grass' }], frequencies: [], updatedAt: 'x' }
    expect(isAerodrome(a)).toBe(true)
  })

  it('accepts extra keys', () => {
    expect(isAerodrome({ ...makeAerodrome(), extra: 1 })).toBe(true)
  })

  it('rejects non-objects', () => {
    expect(isAerodrome(null)).toBe(false)
    expect(isAerodrome([])).toBe(false)
    expect(isAerodrome('LFPN')).toBe(false)
  })

  it('rejects the old format', () => {
    const old = {
      icao: 'LFPN',
      name: 'Toussus',
      lat: 48.75,
      lng: 2.1,
      elevationFt: 538,
      runways: [{ ident: '07L', headingMag: 70, lengthFt: 3608, surface: 'hard' }],
    }
    expect(isAerodrome(old)).toBe(false)
  })

  it('rejects a position without lonDeg', () => {
    expect(isAerodrome(makeAerodrome({ position: { latDeg: 48 } as never }))).toBe(false)
  })

  it('rejects a non finite elevation', () => {
    expect(isAerodrome(makeAerodrome({ elevationFt: Number.NaN }))).toBe(false)
  })

  it('rejects a runway without headingMagDeg', () => {
    const runways = [{ ident: '07L', lengthFt: 3608, surface: 'hard' }] as never
    expect(isAerodrome(makeAerodrome({ runways }))).toBe(false)
  })

  it('rejects an unknown surface', () => {
    const runways = [{ ident: '07L', headingMagDeg: 70, surface: 'water' }] as never
    expect(isAerodrome(makeAerodrome({ runways }))).toBe(false)
  })

  it('rejects absent frequencies', () => {
    const aerodrome: Partial<Aerodrome> = makeAerodrome()
    delete aerodrome.frequencies
    expect(isAerodrome(aerodrome)).toBe(false)
  })

  it('rejects a malformed frequency', () => {
    const frequencies = [{ type: 'TWR', description: '', frequencyMhz: 'x' }] as never
    expect(isAerodrome(makeAerodrome({ frequencies }))).toBe(false)
  })
})
