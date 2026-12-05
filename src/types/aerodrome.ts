import { normalizeIcao } from '@/lib/aerodrome'

// Aerodrome domain model. An unknown value is absent, never 0: `position`, `elevationFt`
// and a runway's `lengthFt`, `todaM`, `ldaM` are optional; `position` is complete when present.

export interface GeoPosition {
  latDeg: number
  lonDeg: number
}

export interface Runway {
  ident: string
  headingMagDeg: number
  lengthFt?: number
  surface: 'hard' | 'grass'
  todaM?: number
  ldaM?: number
}

export interface Frequency {
  type: string
  description: string
  frequencyMhz: number
}

export interface Aerodrome {
  /** Normalized (see normalizeIcao); the key of the store. */
  icao: string
  name: string
  position?: GeoPosition
  elevationFt?: number
  runways: Runway[]
  frequencies: Frequency[]
  /** ISO 8601 date of the last change. */
  updatedAt: string
}

export const AerodromeFactory = {
  empty(icao: string): Aerodrome {
    return {
      icao: normalizeIcao(icao),
      name: '',
      runways: [],
      frequencies: [],
      updatedAt: new Date().toISOString(),
    }
  },

  /** Picks known fields only; optional values stay absent when not provided. */
  fromObject(partial: Partial<Aerodrome> & { icao: string }): Aerodrome {
    const aerodrome: Aerodrome = {
      icao: normalizeIcao(partial.icao),
      name: partial.name ?? '',
      runways: partial.runways ?? [],
      frequencies: partial.frequencies ?? [],
      updatedAt: partial.updatedAt ?? new Date().toISOString(),
    }
    if (partial.position !== undefined) aerodrome.position = partial.position
    if (partial.elevationFt !== undefined) aerodrome.elevationFt = partial.elevationFt
    return aerodrome
  },
}
