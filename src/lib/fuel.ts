import type { FlightBranch, FuelExtra, FuelInputs } from '@/types/dossier'
import { isRecord } from '@/lib/utils/guards'

/**
 * Default fuel inputs: pilot factor 0 % (no margin on the flight time), 10 min taxi + takeoff,
 * 15 min integration + landing, 15 min integration + landing at the alternate, no extra phase,
 * day reserve (30 min). A fresh object on each call, so the `extras` array is never shared.
 */
export function createFuelInputs(): FuelInputs {
  return {
    pilotFactorPct: 0,
    taxiMin: 10,
    landingMin: 15,
    alternateLandingMin: 15,
    extras: [],
    reserveMode: 'day',
  }
}

/** An unnamed extra phase of 15 min. */
export function createFuelExtra(): FuelExtra {
  return { id: crypto.randomUUID(), label: '', durationMin: 15 }
}

/** A finite number, zero or more. */
function isNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isFuelExtra(value: unknown): value is FuelExtra {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    isNonNegative(value.durationMin)
  )
}

/** Structural guard for untrusted data (stored or imported dossier): the whole fuel inputs shape. */
export function isFuelInputs(value: unknown): value is FuelInputs {
  return (
    isRecord(value) &&
    isNonNegative(value.pilotFactorPct) &&
    isNonNegative(value.taxiMin) &&
    isNonNegative(value.landingMin) &&
    isNonNegative(value.alternateLandingMin) &&
    Array.isArray(value.extras) && value.extras.every(isFuelExtra) &&
    (value.reserveMode === 'day' || value.reserveMode === 'night')
  )
}

/** A branch's fuel inputs (own property only), or the defaults when it has none. */
export function branchFuelInputs(fuelInputs: Record<string, FuelInputs>, branchId: string): FuelInputs {
  return Object.hasOwn(fuelInputs, branchId) ? fuelInputs[branchId] : createFuelInputs()
}

/** One entry per branch: existing inputs kept, defaults for new branches, removed branches dropped. */
export function syncFuelInputs(
  branches: FlightBranch[],
  fuelInputs: Record<string, FuelInputs>,
): Record<string, FuelInputs> {
  return Object.fromEntries(branches.map(b => [b.id, branchFuelInputs(fuelInputs, b.id)]))
}
