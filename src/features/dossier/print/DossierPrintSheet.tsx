import type { FlightDossier } from '@/types/dossier'
import { PrintBranchesSheet } from './PrintBranchesSheet'
import { PrintWbFuelSheet } from './PrintWbFuelSheet'
import { printBranchFuel } from './printBranchFuel'

interface Props { dossier: FlightDossier }

/** Print-only view of the dossier: one component per printed page. */
export function DossierPrintSheet({ dossier }: Props) {
  const branchFuel = printBranchFuel(dossier)

  return (
    <div className="max-w-4xl mx-auto">
      <PrintBranchesSheet dossier={dossier} branchFuel={branchFuel} />
      <PrintWbFuelSheet dossier={dossier} branchFuel={branchFuel} />
    </div>
  )
}
