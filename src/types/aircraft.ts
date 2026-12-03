// Aircraft domain model. An unknown value is absent, never 0: `wb`, `performance.takeoff`
// and `performance.landing` are optional groups, but complete when present.

/** One point of the weight and balance diagram. */
export interface WbPoint {
  weightKg: number
  armMm: number
}

/** Loading station: a dry one (pilot, baggage...) or a fuel tank (capacity required). */
export type AircraftWbStation =
  | { name: string; armMm: number; kind: 'dry' }
  | { name: string; armMm: number; kind: 'fuel'; capacityL: number }

export interface AircraftWb {
  emptyWeightPoint: WbPoint
  /** Envelope polygon, in order. */
  envelopePoints: WbPoint[]
  stations: AircraftWbStation[]
}

/** Cruise regime. The first one of the list is the navlog default. */
export interface AircraftRegime {
  label: string
  /** True airspeed. */
  tasKt: number
  fuelBurnLH: number
}

export interface PerformanceTable {
  weightsKg: number[] // ascending
  pressureAltitudesFt: number[] // ascending
  oatsC: number[] // ascending; absolute °C or ISA deviation, see oatAxis
  oatAxis?: 'absolute' | 'isa_delta' // default 'absolute'
  /** Distance in metres, indexed [weight][pressureAltitude][oat]. */
  valuesM: number[][][]
  /** Grass table, same dimensions as valuesM; takes precedence over grassFactor. */
  grassValuesM?: number[][][]
  grassFactor?: number
  weightCorrection?: 'interpolate' | 'quadratic' // default 'interpolate'
  referenceWeightKg?: number // required when quadratic
  weightCorrectionDivisorKg?: number // default: referenceWeightKg
  windCorrections?: Array<{ speedKt: number; factor: number }>
  headwindFactor?: number
  tailwindFactor?: number
}

export interface AircraftPerformance {
  takeoff?: PerformanceTable
  landing?: PerformanceTable
}

export interface Aircraft {
  id: string
  registration: string
  type: string
  regimes: AircraftRegime[]
  wb?: AircraftWb
  performance?: AircraftPerformance
}

export const AircraftFactory = {
  empty(): Aircraft {
    return { id: crypto.randomUUID(), registration: '', type: '', regimes: [] }
  },

  /** Picks known fields only; optional groups stay absent when not provided. */
  fromObject(partial: Partial<Aircraft>): Aircraft {
    const aircraft: Aircraft = {
      id: partial.id ?? crypto.randomUUID(),
      registration: partial.registration ?? '',
      type: partial.type ?? '',
      regimes: partial.regimes ?? [],
    }
    if (partial.wb !== undefined) aircraft.wb = partial.wb
    if (partial.performance !== undefined) aircraft.performance = partial.performance
    return aircraft
  },
}
