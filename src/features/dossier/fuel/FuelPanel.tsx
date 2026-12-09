import { useMemo, useState } from 'react'
import type { FlightDossier, FuelInputs, FlightBranch, FlightSegment } from '@/types/dossier'
import { computeBranchFuel } from '@/lib/aviation/fuelCalc'
import { branchFuelInputs } from '@/lib/fuel'
import { completeBranch, replaceSegment } from '@/lib/branch'
import { totalFuelCapacityL } from '@/lib/aviation/wbCalc'
import { aircraftLabel, maxEnduranceMin } from '@/lib/aircraft'
import type { Aircraft } from '@/types/aircraft'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { findAerodrome, useAerodromeMap } from '@/features/aerodromes/queries'
import { formatAlternateLabel } from '@/lib/aviation/aerodromeRoles'
import { FlightTabStrip } from '@/components/ui/FlightTabStrip'
import { formatDuration } from '@/lib/utils/format'
import { Card } from '@/components/ui/Card'
import { NumberInput } from '@/components/ui/NumberInput'
import { Button } from '@/components/ui/Button'
import { FuelSummaryCard } from './FuelSummaryCard'
import { FuelExtrasEditor } from './FuelExtrasEditor'
import { SegmentCard } from '@/features/dossier/segments/SegmentCard'
import { SegmentsSection } from '@/features/dossier/segments/SegmentsSection'
import { TimelineDot } from '@/components/ui/TimelineDot'
import { ChangeAircraftModal } from '@/features/dossier/ChangeAircraftModal'

interface Props {
  dossier: FlightDossier
  onUpdate: (fuelInputs: Record<string, FuelInputs>) => void
  onUpdateBranches: (branches: FlightBranch[]) => void
  onChangeAircraft?: (aircraft: Aircraft) => void
}

export function FuelPanel({ dossier, onUpdate, onUpdateBranches, onChangeAircraft }: Props) {
  const { branches, fuelInputs, aircraft } = dossier
  const regime = aircraft.regimes.at(0)
  // Unknown (absent) without weight and balance: never shown as 0.
  const fuelCapacity = aircraft.wb ? totalFuelCapacityL(aircraft.wb) : undefined
  const enduranceMin = maxEnduranceMin(aircraft)
  // While the base is loading, the alternate aerodrome is unknown: its code is shown alone.
  const { data: aerodromeMap } = useAerodromeMap()

  const [activeBranchId, setActiveBranchId] = useState(() => branches[0]?.id ?? '')
  const [showChangeModal, setShowChangeModal] = useState(false)
  const validId = branches.some(b => b.id === activeBranchId) ? activeBranchId : (branches[0]?.id ?? '')
  const activeBranch = branches.find(b => b.id === validId)
  const fi: FuelInputs = useMemo(() => branchFuelInputs(fuelInputs, validId), [fuelInputs, validId])

  // Undefined while a segment lacks its distance or heading: the branch is not computed.
  const result = useMemo(() => {
    const complete = activeBranch && completeBranch(activeBranch)
    return complete && regime ? computeBranchFuel(complete, fi, regime) : undefined
  }, [activeBranch, fi, regime])

  const update = (partial: Partial<FuelInputs>) =>
    onUpdate({ ...fuelInputs, [validId]: { ...fi, ...partial } })

  const updateSegment = (seg: FlightSegment) =>
    onUpdateBranches(branches.map(b => (b.id === validId ? replaceSegment(b, seg) : b)))

  const sectionHeader = (label: string) => (
    <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">{label}</h2>
  )

  const subtotalRow = (label: string, value: string) => (
    <div className="flex justify-between items-center py-1.5 border-t border-line mt-2">
      <span className="text-sm font-medium text-ink-2">{label}</span>
      <span className="font-mono text-sm font-semibold text-ink">{value}</span>
    </div>
  )

  if (!regime) {
    return (
      <div className="p-4">
        <MissingAircraftData aircraftId={aircraft.id} what="régime de croisière" />
      </div>
    )
  }

  if (!activeBranch) return null

  const alternateSegment = activeBranch.segments.find(s => s.role === 'ALTERNATE')
  const alternateAero = activeBranch.aerodromes.find(a => a.role === 'ALTERNATE')
  const alternateLabel = alternateAero
    ? formatAlternateLabel(alternateAero.icao, findAerodrome(aerodromeMap, alternateAero.icao)?.name)
    : undefined

  return (
    <div className="flex flex-col h-full">
      <FlightTabStrip branches={branches} activeId={validId} onSelect={setActiveBranchId} />
      <div key={activeBranch.id} className="flex-1 overflow-auto p-4 space-y-5">
        {/* Résumé — Autonomie requise */}
        {!result ? (
          <Card padding="sm" className="border-amber/50 bg-amber/5">
            <p className="text-sm text-ink">Distance ou cap manquant sur un segment : carburant non calculé.</p>
          </Card>
        ) : (
          <FuelSummaryCard result={result} capacityL={fuelCapacity} />
        )}

        {/* Bloc 1 — Appareil */}
        <Card padding="md" inset>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold text-muted uppercase tracking-wider">Appareil</h2>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-ink">{aircraftLabel(aircraft)}</span>
              {onChangeAircraft && (
                <Button variant="ghost" size="sm" onClick={() => setShowChangeModal(true)}>Changer</Button>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mb-4">
            {([
              ['TAS', `${regime.tasKt} kt`],
              ['FB', (60 / regime.tasKt).toFixed(2)],
              ['Conso', `${regime.fuelBurnLH} L/h`],
              ['Capacité', fuelCapacity === undefined ? '—' : `${fuelCapacity} L`],
              ['Autonomie max', enduranceMin === undefined ? '—' : formatDuration(enduranceMin)],
            ] as [string, string][]).map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted">{label}</dt>
                <dd className="font-mono text-ink-2">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="max-w-xs">
            <NumberInput label="Facteur pilote (%)" value={fi.pilotFactorPct}
              onValueChange={pilotFactorPct => update({ pilotFactorPct })} />
          </div>
        </Card>

        {/* Bloc 2 — Segments */}
        <Card padding="md">
          <SegmentsSection
            branch={activeBranch}
            tas={regime.tasKt}
            onChange={updatedBranch => onUpdateBranches(branches.map(b => b.id === validId ? updatedBranch : b))}
          />
          {result && subtotalRow('Temps vol brut', formatDuration(result.rawFlightTimeMin))}
        </Card>

        {/* Bloc 3 — Temps complémentaires */}
        <Card padding="md">
          {sectionHeader('Temps complémentaires')}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <NumberInput label="Roulage déc. (min)" value={fi.taxiMin}
              onValueChange={taxiMin => update({ taxiMin })} />
            <NumberInput label="Intégration att. (min)" value={fi.landingMin}
              onValueChange={landingMin => update({ landingMin })} />
          </div>
          <FuelExtrasEditor extras={fi.extras} onChange={extras => update({ extras })} />
          {result && subtotalRow('Temps de vol total', formatDuration(result.totalFlightTimeMin))}
          {result && subtotalRow('Essence vol', `${result.flightFuelL.toFixed(1)} L`)}
        </Card>

        {/* Bloc 4 — Déroutement planifié */}
        {alternateSegment && (
          <Card padding="md">
            {sectionHeader('Déroutement planifié')}
            <div className="flex gap-2.5 mb-4">
              <TimelineDot color="var(--color-amber)" connected={false} />
              <div className="flex-1">
                <SegmentCard
                  key={alternateSegment.id}
                  segment={alternateSegment} tas={regime.tasKt}
                  isLastEnroute={false}
                  onChange={updateSegment}
                  canMoveUp={false} canMoveDown={false}
                  alternateLabel={alternateLabel}
                />
              </div>
            </div>
            <div className="max-w-xs mb-2">
              <NumberInput label="Intégration alt. (min)" value={fi.alternateLandingMin}
                onValueChange={alternateLandingMin => update({ alternateLandingMin })} />
            </div>
            {result && subtotalRow('Temps de déroutement', formatDuration(result.totalAlternateTimeMin))}
            {result && subtotalRow('Essence déroutement', `${result.alternateFuelL.toFixed(1)} L`)}
          </Card>
        )}

        {/* Bloc 5 — Réserve réglementaire */}
        <Card padding="md">
          {sectionHeader('Réserve réglementaire')}
          <div className="flex gap-2">
            {(['day', 'night'] as const).map(mode => (
              <button key={mode} onClick={() => update({ reserveMode: mode })}
                className={`flex-1 py-2 text-sm rounded border transition-colors ${
                  fi.reserveMode === mode
                    ? 'border-amber text-amber bg-amber/10'
                    : 'border-line text-muted hover:text-ink'
                }`}>
                {mode === 'day' ? 'Jour (30 min)' : 'Nuit (45 min)'}
              </button>
            ))}
          </div>
        </Card>
      </div>
      {showChangeModal && onChangeAircraft && (
        <ChangeAircraftModal
          currentAircraftId={aircraft.id}
          onConfirm={onChangeAircraft}
          onClose={() => setShowChangeModal(false)}
        />
      )}
    </div>
  )
}
