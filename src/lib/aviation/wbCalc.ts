import type { WbLoading } from '@/types/dossier'
import type { AircraftWb, WbPoint } from '@/types/aircraft'
import { stationLoad } from '@/lib/wb'
import { FUEL_DENSITY_KGL } from './constants'

export interface WbResult {
  totalWeightKg: number
  totalMomentKgMm: number
  cgMm: number          // mm from the datum
  inEnvelope: boolean
}

export function computeWB(
  wb: AircraftWb,
  loading: WbLoading,
  fuelDensity = FUEL_DENSITY_KGL,
): WbResult {
  const { emptyWeightPoint } = wb
  let totalWeight = emptyWeightPoint.weightKg
  let totalMoment = emptyWeightPoint.weightKg * emptyWeightPoint.armMm

  for (const station of wb.stations) {
    // A station absent from the loading is empty (0).
    const w = station.kind === 'fuel'
      ? (stationLoad(loading.fuelL, station.name) ?? 0) * fuelDensity
      : (stationLoad(loading.dryKg, station.name) ?? 0)
    totalWeight += w
    totalMoment += w * station.armMm
  }

  const cgMm = totalWeight > 0 ? totalMoment / totalWeight : 0
  const inEnvelope = pointInPolygon(totalWeight, cgMm, wb.envelopePoints)

  return { totalWeightKg: totalWeight, totalMomentKgMm: totalMoment, cgMm, inEnvelope }
}

export function totalFuelCapacityL(wb: AircraftWb): number {
  return wb.stations.reduce((sum, s) => (s.kind === 'fuel' ? sum + s.capacityL : sum), 0)
}

function pointInPolygon(w: number, cg: number, polygon: WbPoint[]): boolean {
  let inside = false
  const n = polygon.length
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const { weightKg: wi, armMm: cgi } = polygon[i]
    const { weightKg: wj, armMm: cgj } = polygon[j]
    const intersect =
      cgi > cg !== cgj > cg && w < ((wj - wi) * (cg - cgi)) / (cgj - cgi) + wi
    if (intersect) inside = !inside
  }
  return inside
}
