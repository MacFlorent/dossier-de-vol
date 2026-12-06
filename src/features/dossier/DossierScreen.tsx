import type { FlightDossier, FlightBranch } from '@/types/dossier'
import type { DossierTab } from './tabs'
import { BranchesPanel } from '@/features/dossier/branches/BranchesPanel'
import { FuelPanel } from '@/features/dossier/fuel/FuelPanel'
import { WbPanel } from '@/features/dossier/wb/WbPanel'
import { PerfPanel } from '@/features/dossier/perf/PerfPanel'
import { DossierPrintSheet } from '@/features/dossier/print/DossierPrintSheet'
import { syncFuelInputs } from '@/lib/fuel'
import { applyAircraftChange } from '@/lib/dossier'

interface DossierScreenProps {
  dossier: FlightDossier
  activeTab: DossierTab
  onUpdate: (dossier: FlightDossier) => void
}

export function DossierScreen({ dossier, activeTab, onUpdate }: DossierScreenProps) {
  const now = () => new Date().toISOString()
  const update = (partial: Partial<FlightDossier>) =>
    onUpdate({ ...dossier, ...partial, updatedAt: now() })

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="no-print flex flex-col min-h-0 flex-1">
        {activeTab === 'branches' && (
          <BranchesPanel
            branches={dossier.branches}
            aircraft={dossier.aircraft}
            onUpdate={(branches: FlightBranch[]) =>
              update({ branches, fuelInputs: syncFuelInputs(branches, dossier.fuelInputs) })}
          />
        )}
        {activeTab === 'fuel' && (
          <FuelPanel
            dossier={dossier}
            onUpdate={(fuelInputs) => update({ fuelInputs })}
            onUpdateBranches={(branches: FlightBranch[]) => update({ branches })}
            onChangeAircraft={(newAircraft) => onUpdate(applyAircraftChange(dossier, newAircraft))}
          />
        )}
        {activeTab === 'wb' && (
          <WbPanel dossier={dossier} onUpdate={(loading) => update({ loading })} />
        )}
        {activeTab === 'perf' && (
          <PerfPanel
            dossier={dossier}
            onUpdate={(perfInputs) => update({ perfInputs })}
            onUpdateRegulatory={(perfRegulatoryFactor) => update({ perfRegulatoryFactor })}
            onUpdateExtraAerodromes={(perfExtraAerodromes) => update({ perfExtraAerodromes })}
          />
        )}
      </div>
      <div className="print-only">
        <DossierPrintSheet dossier={dossier} />
      </div>
    </div>
  )
}
