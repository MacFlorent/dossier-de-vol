import { computeBranchFuel } from './fuelCalc'
import { createFuelInputs } from '@/lib/fuel'
import type { FlightDossier } from '@/types/dossier'
import { completeBranch, enrouteDistanceNm } from '@/lib/branch'

export interface DossierTotals {
  branchCount: number
  /** Absent when an en-route segment has no distance. */
  totalDistanceNm?: number
  /** Absent when the aircraft has no cruise regime or a branch is incomplete: times cannot be computed. */
  totalFlightTimeMin?: number
  totalRequiredEnduranceMin?: number
}

export function computeDossierTotals(dossier: FlightDossier): DossierTotals {
  const totals: DossierTotals = { branchCount: dossier.branches.length }

  const distances = dossier.branches.map(enrouteDistanceNm)
  if (distances.every((d): d is number => d !== undefined)) {
    totals.totalDistanceNm = distances.reduce((sum, d) => sum + d, 0)
  }

  const regime = dossier.aircraft.regimes.at(0)
  if (!regime) return totals

  let totalFlightTimeMin = 0
  let totalRequiredEnduranceMin = 0
  for (const branch of dossier.branches) {
    const complete = completeBranch(branch)
    if (!complete) return totals
    const fi = dossier.fuelInputs[branch.id] ?? createFuelInputs()
    const result = computeBranchFuel(complete, fi, regime)
    totalFlightTimeMin += result.totalFlightTimeMin
    totalRequiredEnduranceMin += result.requiredEnduranceMin
  }

  return { ...totals, totalFlightTimeMin, totalRequiredEnduranceMin }
}
