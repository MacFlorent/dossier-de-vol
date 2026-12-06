import type { FlightDossier, WbLoading } from '@/types/dossier'
import type { AircraftWb } from '@/types/aircraft'
import { envelopeMaxWeightKg } from '@/lib/wb'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { LoadingTable } from './LoadingTable'
import { WbResultsCard } from './WbResultsCard'
import { EnvelopeChart } from './EnvelopeChart'
import { computeWbScenarios, wbStatus } from './wbScenarios'

interface Props {
  dossier: FlightDossier
  onUpdate: (loading: WbLoading) => void
}

export function WbPanel({ dossier, onUpdate }: Props) {
  const { wb, id } = dossier.aircraft
  if (!wb) {
    return (
      <div className="p-4">
        <MissingAircraftData aircraftId={id} what="masse et centrage" />
      </div>
    )
  }
  return <WbPanelContent wb={wb} loading={dossier.loading} onUpdate={onUpdate} />
}

function WbPanelContent({ wb, loading, onUpdate }: { wb: AircraftWb; loading: WbLoading; onUpdate: Props['onUpdate'] }) {
  // Cheap pure computation: done in render, no memoization needed.
  const scenarios = computeWbScenarios(wb, loading)
  const status = wbStatus(scenarios)
  const { zeroFuel, current, fullFuel } = scenarios

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-auto p-4 space-y-5">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">Chargement</h2>
            <LoadingTable wb={wb} loading={loading} onUpdate={onUpdate} />
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">Résultats M&amp;C</h2>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <WbResultsCard scenarios={scenarios} maxWeightKg={envelopeMaxWeightKg(wb)} />
          </div>
        </div>

        <Card padding="sm">
          <p className="text-xs text-dim uppercase tracking-wider mb-2">Enveloppe de centrage</p>
          <EnvelopeChart
            points={wb.envelopePoints}
            zeroFuel={{ weightKg: zeroFuel.totalWeightKg, cgMm: zeroFuel.cgMm }}
            current={{ weightKg: current.totalWeightKg, cgMm: current.cgMm }}
            full={{ weightKg: fullFuel.totalWeightKg, cgMm: fullFuel.cgMm }}
          />
        </Card>
      </div>
    </div>
  )
}
