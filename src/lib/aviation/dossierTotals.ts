import { computeBranchFuel, DEFAULT_FUEL_INPUTS } from './fuelCalc'
import type { FlightDossier } from '../../types'

export interface DossierTotals {
  branchCount: number
  totalDistanceNm: number
  totalFlightTimeMin: number
  totalRequiredEnduranceMin: number
}

export function computeDossierTotals(dossier: FlightDossier): DossierTotals {
  const regime = dossier.aircraft.characteristics.regimes[0]
  let totalDistanceNm = 0
  let totalFlightTimeMin = 0
  let totalRequiredEnduranceMin = 0

  for (const branch of dossier.branches) {
    const fi = dossier.fuelInputs[branch.id] ?? DEFAULT_FUEL_INPUTS
    const result = computeBranchFuel(branch, fi, regime)
    totalDistanceNm += result.totalDistanceNm
    totalFlightTimeMin += result.totalFlightTimeMin
    totalRequiredEnduranceMin += result.requiredEnduranceMin
  }

  return { branchCount: dossier.branches.length, totalDistanceNm, totalFlightTimeMin, totalRequiredEnduranceMin }
}
