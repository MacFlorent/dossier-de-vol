import type { AircraftSnapshot, FlightDossier, StationLoading } from '../types'
import type { Aircraft } from '@/types/aircraft'
import { aircraftLabel } from '@/lib/aircraft'
import { DEFAULT_FUEL_INPUTS } from './aviation/fuelCalc'

/** Every station of the aircraft at 0; empty when the aircraft has no weight and balance. */
function emptyLoading(aircraft: Aircraft): StationLoading {
  return Object.fromEntries((aircraft.wb?.stations ?? []).map(s => [s.name, 0]))
}

/** Stations that still exist keep their loading, new ones start at 0, removed ones are dropped. */
function reloadedLoading(previous: StationLoading, aircraft: Aircraft): StationLoading {
  return Object.fromEntries((aircraft.wb?.stations ?? []).map(s => [s.name, previous[s.name] ?? 0]))
}

export function applyAircraftChange(dossier: FlightDossier, newAircraft: Aircraft): FlightDossier {
  const snapshot: AircraftSnapshot = { ...newAircraft, snapshotAt: new Date().toISOString() }
  // Reloading the same aircraft from the fleet keeps what the user entered; another aircraft starts clean.
  const isReload = newAircraft.id === dossier.aircraft.id
  return {
    ...dossier,
    aircraft: snapshot,
    fuelInputs: Object.fromEntries(
      dossier.branches.map(b => [b.id, dossier.fuelInputs[b.id] ?? { ...DEFAULT_FUEL_INPUTS }])
    ),
    loading: isReload ? reloadedLoading(dossier.loading, newAircraft) : emptyLoading(newAircraft),
    perfInputs: isReload ? dossier.perfInputs : {},
    updatedAt: new Date().toISOString(),
  }
}

export function createNewDossier(aircraft: Aircraft, now: Date): FlightDossier {
  const branchId = crypto.randomUUID()
  return {
    id: crypto.randomUUID(),
    name: `${aircraftLabel(aircraft)} ${now.toISOString().slice(0, 10)}`,
    date: now.toISOString().slice(0, 10),
    departureTime: '',
    aircraft: { ...aircraft, snapshotAt: now.toISOString() },
    branches: [{
      id: branchId,
      label: 'Aller',
      aerodromes: [],
      segments: [{ id: crypto.randomUUID(), role: 'ENROUTE' as const, name: 'Vol', distanceNm: 0, headingMag: 0, wind: null }],
      notes: '',
    }],
    fuelInputs: {
      [branchId]: { ...DEFAULT_FUEL_INPUTS },
    },
    loading: emptyLoading(aircraft),
    perfRegulatory: 1.0,
    perfInputs: {},
    perfExtraAerodromes: [],
    notes: '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  }
}
