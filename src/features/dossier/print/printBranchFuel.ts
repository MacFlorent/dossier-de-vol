import type { FlightDossier } from '@/types/dossier'
import { computeBranchFuel, type BranchFuelResult } from '@/lib/aviation/fuelCalc'
import { completeBranch } from '@/lib/branch'
import { branchFuelInputs } from '@/lib/fuel'

/**
 * Fuel of each branch, by branch id, computed once for the whole sheet.
 * `undefined` when the aircraft has no regime or the branch has an incomplete segment.
 * A branch without fuel inputs uses the defaults, like the Fuel tab.
 */
export function printBranchFuel(dossier: FlightDossier): Record<string, BranchFuelResult | undefined> {
  const regime = dossier.aircraft.regimes.at(0)
  return Object.fromEntries(dossier.branches.map(branch => {
    const complete = completeBranch(branch)
    const result = regime && complete
      ? computeBranchFuel(complete, branchFuelInputs(dossier.fuelInputs, branch.id), regime)
      : undefined
    return [branch.id, result]
  }))
}
