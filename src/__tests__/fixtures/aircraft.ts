import type { Aircraft, PerformanceTable } from '@/types/aircraft'
import type { AircraftSnapshot } from '@/types/dossier'

function makeTable(base: number): PerformanceTable {
  // weights x pressure altitudes x OATs = 2 x 2 x 2
  return {
    weightsKg: [800, 900],
    pressureAltitudesFt: [0, 2000],
    oatsC: [0, 30],
    valuesM: [
      [
        [base, base + 40],
        [base + 30, base + 80],
      ],
      [
        [base + 60, base + 100],
        [base + 90, base + 140],
      ],
    ],
  }
}

/** A complete, realistic aircraft with a fresh id on each call. */
export function makeAircraft(overrides: Partial<Aircraft> = {}): Aircraft {
  return {
    id: crypto.randomUUID(),
    registration: 'F-BPCT',
    type: 'DR400-120',
    regimes: [{ label: '75% puissance', tasKt: 115, fuelBurnLH: 25 }],
    wb: {
      emptyWeightPoint: { weightKg: 615, armMm: 345 },
      envelopePoints: [
        { weightKg: 500, armMm: 205 },
        { weightKg: 500, armMm: 430 },
        { weightKg: 900, armMm: 430 },
        { weightKg: 900, armMm: 380 },
        { weightKg: 750, armMm: 205 },
      ],
      stations: [
        { name: 'Pilote et passager avant', armMm: 410, kind: 'dry' },
        { name: 'Carburant', armMm: 1120, kind: 'fuel', capacityL: 110 },
      ],
    },
    performance: { takeoff: makeTable(250), landing: makeTable(300) },
    ...overrides,
  }
}

/** The aircraft as embedded in a dossier: `makeAircraft` plus a fixed `snapshotAt`. */
export function makeAircraftSnapshot(overrides: Partial<Aircraft> = {}): AircraftSnapshot {
  return { ...makeAircraft(overrides), snapshotAt: '2026-01-01T00:00:00.000Z' }
}
