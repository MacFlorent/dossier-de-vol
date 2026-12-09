import type { AircraftWb } from '@/types/aircraft'
import type { WbLoading } from '@/types/dossier'
import { isRecord } from '@/lib/utils/guards'

/**
 * An empty loading. A station absent from the loading is an empty station (0): unlike a distance,
 * a load that was not typed is not "unknown", an unoccupied seat weighs nothing. So no zeros are created,
 * and `computeWB` reads a missing station as 0. A fresh object on each call, never shared.
 */
export function createWbLoading(): WbLoading {
  return { dryKg: {}, fuelL: {} }
}

/** The load of a station by name, own properties only (a station named `constructor` is not inherited); undefined when absent. */
export function stationLoad(record: Record<string, number>, name: string): number | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined
}

/** A record of finite numbers, zero or more. */
function isNonNegativeRecord(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.values(value).every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)
  )
}

/** Structural guard for untrusted data (stored or imported dossier): the whole loading shape. */
export function isWbLoading(value: unknown): value is WbLoading {
  return isRecord(value) && isNonNegativeRecord(value.dryKg) && isNonNegativeRecord(value.fuelL)
}

/**
 * Keeps the loads of the stations that still exist with the same kind (dry or fuel);
 * the others (renamed, removed, kind changed) are dropped. Without weight and balance: an empty loading.
 */
export function retainWbLoading(loading: WbLoading, wb: AircraftWb | undefined): WbLoading {
  const retained = createWbLoading()
  for (const station of wb?.stations ?? []) {
    const bucket = station.kind === 'fuel' ? 'fuelL' : 'dryKg'
    const value = stationLoad(loading[bucket], station.name)
    if (value !== undefined) retained[bucket][station.name] = value
  }
  return retained
}

/** The highest weight of the envelope (the maximum weight); undefined when the envelope is empty. */
export function envelopeMaxWeightKg(wb: AircraftWb): number | undefined {
  if (wb.envelopePoints.length === 0) return undefined
  return Math.max(...wb.envelopePoints.map(p => p.weightKg))
}
