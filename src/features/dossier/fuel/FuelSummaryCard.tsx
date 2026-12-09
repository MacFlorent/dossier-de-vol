import type { BranchFuelResult } from '@/lib/aviation/fuelCalc'
import { formatDuration } from '@/lib/utils/format'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { fuelStatus } from './fuelStatus'

interface Props {
  result: BranchFuelResult
  capacityL?: number
}

export function FuelSummaryCard({ result, capacityL }: Props) {
  const hasNegativeGs = result.segmentDetails.some(d => d.gs <= 0)
  const status = fuelStatus({ requiredFuelL: result.requiredFuelL, capacityL, hasNegativeGs })

  return (
    <Card padding="md">
      <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">Autonomie requise</h2>
      <dl className="space-y-2">
        <div className="flex justify-between text-sm">
          <dt className="text-muted">Distance totale</dt>
          <dd className="font-mono text-ink-2">{result.totalDistanceNm} nm</dd>
        </div>
        <div className="flex justify-between text-sm">
          <dt className="text-muted">Temps de vol brut</dt>
          <dd className="font-mono text-ink-2">{formatDuration(result.rawFlightTimeMin)}</dd>
        </div>
        <div className="flex justify-between text-sm">
          <dt className="text-muted">Temps de vol réel</dt>
          <dd className="font-mono text-ink-2">{formatDuration(result.totalFlightTimeMin)}</dd>
        </div>
        <div className="flex justify-between items-baseline border-t border-line pt-2">
          <dt className="text-ink-2">Autonomie requise</dt>
          <dd className="font-mono text-xl font-bold text-ink">
            {formatDuration(result.requiredEnduranceMin)}
          </dd>
        </div>
        <div className="flex justify-between items-baseline">
          <dt className="text-ink-2">Essence requise</dt>
          <dd className="font-mono text-xl font-bold text-ink">
            {result.requiredFuelL.toFixed(1)} L
            <span className="text-sm font-normal text-dim ml-2">
              / {result.requiredFuelKg.toFixed(1)} kg
            </span>
          </dd>
        </div>
        <div className="flex justify-between items-center border-t border-line pt-2 text-sm">
          <dt className="text-muted">Capacité</dt>
          <dd className="font-mono text-ink-2">{capacityL === undefined ? '—' : `${capacityL} L`}</dd>
        </div>
      </dl>
      {status && (
        <div className="mt-3">
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
      )}
    </Card>
  )
}
