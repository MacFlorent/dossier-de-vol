import type { Aircraft } from '@/types/aircraft'
import type { AircraftSnapshot, FlightDossier, StationLoading } from '@/types/dossier'
import { isAircraft } from '@/lib/aircraft'
import { DEFAULT_FUEL_INPUTS } from '@/lib/aviation/fuelCalc'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isBranch(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    Array.isArray(value.aerodromes) &&
    Array.isArray(value.segments)
  )
}

/**
 * Shallow structural guard for untrusted data (stored or imported dossier). Checks the root
 * fields, the aircraft snapshot and the branch skeleton; the tab sub-objects are only checked
 * to be plain objects (each tab will deepen this when it migrates).
 */
export function isDossier(value: unknown): value is FlightDossier {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.date === 'string' &&
    typeof value.departureTime === 'string' &&
    isAircraft(value.aircraft) &&
    typeof (value.aircraft as unknown as Record<string, unknown>).snapshotAt === 'string' &&
    Array.isArray(value.branches) && value.branches.every(isBranch) &&
    isRecord(value.fuelInputs) &&
    isRecord(value.loading) &&
    typeof value.perfRegulatory === 'number' &&
    isRecord(value.perfInputs) &&
    Array.isArray(value.perfExtraAerodromes) && value.perfExtraAerodromes.every(a => typeof a === 'string') &&
    typeof value.notes === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

/** Stations that still exist keep their loading, new ones start at 0, removed ones are dropped. */
function reloadedLoading(previous: StationLoading, aircraft: Aircraft): StationLoading {
  return Object.fromEntries((aircraft.wb?.stations ?? []).map(s => [s.name, previous[s.name] ?? 0]))
}

function emptyLoading(aircraft: Aircraft): StationLoading {
  return Object.fromEntries((aircraft.wb?.stations ?? []).map(s => [s.name, 0]))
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

/** A copy under a new id, named "<name> (copie)", created and updated at `now`. */
export function duplicateDossier(dossier: FlightDossier, now: Date): FlightDossier {
  const iso = now.toISOString()
  return { ...dossier, id: crypto.randomUUID(), name: `${dossier.name} (copie)`, createdAt: iso, updatedAt: iso }
}
