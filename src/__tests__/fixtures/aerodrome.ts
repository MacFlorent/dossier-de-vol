import type { Aerodrome } from '@/types/aerodrome'

/** A complete, realistic aerodrome (LFPN). */
export function makeAerodrome(overrides: Partial<Aerodrome> = {}): Aerodrome {
  return {
    icao: 'LFPN',
    name: 'Toussus-le-Noble',
    position: { latDeg: 48.7519, lonDeg: 2.1062 },
    elevationFt: 538,
    runways: [{ ident: '07L', headingMagDeg: 70, lengthFt: 3608, surface: 'hard' }],
    frequencies: [],
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}
