import type { StationLoading } from '@/types/dossier'
import type { WBResult } from '@/types'
import type { AircraftWb, WbPoint } from '@/types/aircraft'
import { FUEL_DENSITY_KGL } from './constants'

export function computeWB(
  wb: AircraftWb,
  loading: StationLoading,
  fuelDensity = FUEL_DENSITY_KGL,
): WBResult {
  const { emptyWeightPoint } = wb
  let totalWeight = emptyWeightPoint.weightKg
  let totalMoment = emptyWeightPoint.weightKg * emptyWeightPoint.armMm

  for (const station of wb.stations) {
    const raw = loading[station.name] ?? 0
    const w = station.kind === 'fuel' ? raw * fuelDensity : raw
    totalWeight += w
    totalMoment += w * station.armMm
  }

  const cg = totalWeight > 0 ? totalMoment / totalWeight : 0
  const inEnvelope = pointInPolygon(totalWeight, cg, wb.envelopePoints)

  return { totalWeight, totalMoment, cg, inEnvelope }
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
