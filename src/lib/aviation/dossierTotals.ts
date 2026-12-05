import { computeBranchFuel, DEFAULT_FUEL_INPUTS } from './fuelCalc'
import type { FlightDossier } from '@/types/dossier'

export interface DossierTotals {
  branchCount: number
  totalDistanceNm: number
  /** Absent when the aircraft has no cruise regime: times cannot be computed. */
  totalFlightTimeMin?: number
  totalRequiredEnduranceMin?: number
}

export function computeDossierTotals(dossier: FlightDossier): DossierTotals {
  const branchCount = dossier.branches.length
  const totalDistanceNm = dossier.branches.reduce(
    (sum, branch) =>
      sum + branch.segments.filter(s => s.role === 'ENROUTE').reduce((s, seg) => s + seg.distanceNm, 0),
    0,
  )

  const regime = dossier.aircraft.regimes.at(0)
  if (!regime) return { branchCount, totalDistanceNm }

  let totalFlightTimeMin = 0
  let totalRequiredEnduranceMin = 0
  for (const branch of dossier.branches) {
    const fi = dossier.fuelInputs[branch.id] ?? DEFAULT_FUEL_INPUTS
    const result = computeBranchFuel(branch, fi, regime)
    totalFlightTimeMin += result.totalFlightTimeMin
    totalRequiredEnduranceMin += result.requiredEnduranceMin
  }

  return { branchCount, totalDistanceNm, totalFlightTimeMin, totalRequiredEnduranceMin }
}
