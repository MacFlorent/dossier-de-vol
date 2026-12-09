import type { Aircraft } from '@/types/aircraft'
import type { AircraftSnapshot, FlightDossier } from '@/types/dossier'
import { isAircraft } from '@/lib/aircraft'
import { isFlightBranch } from '@/lib/branch'
import { isRecord } from '@/lib/utils/guards'
import { isFuelInputs, syncFuelInputs } from '@/lib/fuel'
import { isTerrainPerfInputs } from '@/lib/perf'
import { createWbLoading, isWbLoading, retainWbLoading } from '@/lib/wb'

/**
 * Structural guard for untrusted data (stored or imported dossier). Checks the root fields,
 * the aircraft snapshot and the whole shape of the branches, fuel inputs, loading and performance inputs; `perfInputs` is only
 * checked to be a record of valid inputs (its keys are free ICAO codes).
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
    Array.isArray(value.branches) && value.branches.every(isFlightBranch) &&
    isRecord(value.fuelInputs) && Object.values(value.fuelInputs).every(isFuelInputs) &&
    isWbLoading(value.loading) &&
    typeof value.perfRegulatoryFactor === 'number' && Number.isFinite(value.perfRegulatoryFactor) && value.perfRegulatoryFactor >= 1 &&
    isRecord(value.perfInputs) && Object.values(value.perfInputs).every(isTerrainPerfInputs) &&
    Array.isArray(value.perfExtraAerodromes) && value.perfExtraAerodromes.every(a => typeof a === 'string') &&
    typeof value.notes === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

export function applyAircraftChange(dossier: FlightDossier, newAircraft: Aircraft): FlightDossier {
  const snapshot: AircraftSnapshot = { ...newAircraft, snapshotAt: new Date().toISOString() }
  // Reloading the same aircraft from the fleet keeps what the user entered; another aircraft starts clean.
  const isReload = newAircraft.id === dossier.aircraft.id
  return {
    ...dossier,
    aircraft: snapshot,
    fuelInputs: syncFuelInputs(dossier.branches, dossier.fuelInputs),
    loading: isReload ? retainWbLoading(dossier.loading, newAircraft.wb) : createWbLoading(),
    perfInputs: isReload ? dossier.perfInputs : {},
    updatedAt: new Date().toISOString(),
  }
}

/** A copy under a new id, named "<name> (copie)", created and updated at `now`. */
export function duplicateDossier(dossier: FlightDossier, now: Date): FlightDossier {
  const iso = now.toISOString()
  return { ...dossier, id: crypto.randomUUID(), name: `${dossier.name} (copie)`, createdAt: iso, updatedAt: iso }
}
