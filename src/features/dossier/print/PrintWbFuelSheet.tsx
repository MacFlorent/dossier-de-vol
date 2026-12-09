import type { FlightDossier } from '@/types/dossier'
import type { BranchFuelResult } from '@/lib/aviation/fuelCalc'
import { computeWB, totalFuelCapacityL } from '@/lib/aviation/wbCalc'
import { FUEL_DENSITY_KGL } from '@/lib/aviation/constants'
import { MissingAircraftData } from '@/components/ui/MissingAircraftData'
import { Badge } from '@/components/ui/Badge'
import { branchFuelInputs } from '@/lib/fuel'
import { formatDuration } from '@/lib/utils/format'
import { stationLoad } from '@/lib/wb'

interface Props {
  dossier: FlightDossier
  branchFuel: Record<string, BranchFuelResult | undefined>
}

/** Printed page 2: weight and balance, fuel per branch, remarks. */
export function PrintWbFuelSheet({ dossier, branchFuel }: Props) {
  const { aircraft, branches, loading, fuelInputs } = dossier

  const { wb } = aircraft
  const wbDep = wb ? computeWB(wb, loading) : undefined
  const regime = aircraft.regimes.at(0)

  return (
    <div className="print-sheet px-6 pb-8 mt-8 no-print-break">
      <header className="mb-4 pb-2 border-b border-line">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold text-ink">Masse & Centrage</h2>
          <p className="text-xs font-mono text-muted">{dossier.name} · {dossier.date}</p>
        </div>
      </header>

      <div className="grid gap-6 sm:grid-cols-2">
        <section>
          <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">Chargement</h3>
          {!wb || !wbDep ? (
            <MissingAircraftData aircraftId={aircraft.id} what="masse et centrage" />
          ) : (
            <>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-dim border-b border-line">
                    <th className="text-left py-1">Station</th>
                    <th className="text-right py-1">Bras (mm)</th>
                    <th className="text-right py-1">Masse (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line/30">
                    <td className="py-1 text-ink-2">À vide</td>
                    <td className="text-right py-1 font-mono">{wb.emptyWeightPoint.armMm}</td>
                    <td className="text-right py-1 font-mono">{wb.emptyWeightPoint.weightKg}</td>
                  </tr>
                  {wb.stations.map(st => (
                    <tr key={st.name} className="border-b border-line/30">
                      <td className="py-1 text-ink-2">{st.name}</td>
                      <td className="text-right py-1 font-mono">{st.armMm}</td>
                      <td className="text-right py-1 font-mono">
                        {st.kind === 'fuel'
                          ? ((stationLoad(loading.fuelL, st.name) ?? 0) * FUEL_DENSITY_KGL).toFixed(1)
                          : (stationLoad(loading.dryKg, st.name) ?? 0).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-line font-semibold">
                    <td className="py-1">TOTAL départ</td>
                    <td className="text-right py-1 font-mono">{wbDep.cgMm.toFixed(0)}</td>
                    <td className="text-right py-1 font-mono">{wbDep.totalWeightKg.toFixed(0)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-2">
                <Badge variant={wbDep.inEnvelope ? 'success' : 'error'}>
                  {wbDep.inEnvelope ? 'Dans l\'enveloppe' : 'HORS ENVELOPPE'}
                </Badge>
              </div>
            </>
          )}
        </section>

        <section>
          <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">Carburant par branche</h3>
          {!regime ? (
            <MissingAircraftData aircraftId={aircraft.id} what="régime de croisière" />
          ) : branches.length === 0 ? (
            <p className="text-xs text-muted">Aucune branche.</p>
          ) : (
            <dl className="space-y-2 text-xs">
              {branches.map(branch => {
                const fuel = branchFuel[branch.id]
                if (!fuel) return (
                  <div key={branch.id} className="flex justify-between">
                    <dt className="text-muted">{branch.label}</dt>
                    <dd className="font-mono text-dim">—</dd>
                  </div>
                )
                const { reserveMode } = branchFuelInputs(fuelInputs, branch.id)
                return (
                  <div key={branch.id} className="border-b border-line/30 pb-1">
                    <div className="flex justify-between font-medium">
                      <dt className="text-ink">{branch.label}</dt>
                      <dd className="font-mono">{fuel.requiredFuelL.toFixed(1)} L</dd>
                    </div>
                    <div className="flex justify-between text-dim">
                      <dt>Réserve {formatDuration(fuel.reserveMin)} · {reserveMode === 'day' ? 'Jour' : 'Nuit'}</dt>
                      <dd className="font-mono">{fuel.requiredFuelKg.toFixed(1)} kg</dd>
                    </div>
                  </div>
                )
              })}
              <div className="flex justify-between text-dim">
                <dt>Capacité avion</dt>
                <dd className="font-mono">{wb ? `${totalFuelCapacityL(wb)} L` : '—'}</dd>
              </div>
            </dl>
          )}
        </section>
      </div>

      <section className="mt-6">
        <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Remarques</h3>
        <div className="border border-line rounded min-h-[80px] p-2 text-xs text-dim">
          {dossier.notes || <span className="italic">—</span>}
        </div>
      </section>
    </div>
  )
}
