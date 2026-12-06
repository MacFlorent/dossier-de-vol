import type { AircraftWb } from '@/types/aircraft'
import type { WbLoading } from '@/types/dossier'
import { FUEL_DENSITY_KGL } from '@/lib/aviation/constants'
import { stationLoad } from '@/lib/wb'
import { Card } from '@/components/ui/Card'
import { OptionalNumberInput } from '@/components/ui/NumberInput'

interface Props {
  wb: AircraftWb
  loading: WbLoading
  onUpdate: (loading: WbLoading) => void
}

/** Returns the record with `name` set to `value`, or without `name` when `value` is undefined. */
function withStation(record: Record<string, number>, name: string, value: number | undefined) {
  const next = { ...record }
  if (value === undefined) delete next[name]
  else next[name] = value
  return next
}

export function LoadingTable({ wb, loading, onUpdate }: Props) {
  const dryStations = wb.stations.filter(s => s.kind === 'dry')
  const fuelStations = wb.stations.filter(s => s.kind === 'fuel')
  const dryTotal = dryStations.reduce((sum, st) => sum + (stationLoad(loading.dryKg, st.name) ?? 0), 0)

  return (
    <Card padding="sm" inset>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-dim uppercase">
            <th className="text-left pb-2">Station</th>
            <th className="text-right pb-2">Masse</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          <tr>
            <td className="py-2 text-muted">Avion vide</td>
            <td className="py-2 text-right font-mono text-dim">{wb.emptyWeightPoint.weightKg} kg</td>
          </tr>

          {dryStations.map(st => (
            <tr key={st.name}>
              <td className="py-1.5 text-ink-2">{st.name}</td>
              <td className="py-1.5 pl-2">
                <div className="flex items-start justify-end gap-1">
                  <div className="w-20 shrink-0">
                    <OptionalNumberInput aria-label={`${st.name} (kg)`} className="text-right font-mono"
                      placeholder="0"
                      value={stationLoad(loading.dryKg, st.name)}
                      onValueChange={v => onUpdate({ ...loading, dryKg: withStation(loading.dryKg, st.name, v) })} />
                  </div>
                  <span className="text-xs text-dim py-1.5">kg</span>
                </div>
              </td>
            </tr>
          ))}

          {fuelStations.map(st => {
            const valKg = (stationLoad(loading.fuelL, st.name) ?? 0) * FUEL_DENSITY_KGL
            return (
              <tr key={st.name}>
                <td className="py-1.5">
                  <div className="text-ink-2">{st.name}</div>
                  <div className="text-xs text-dim mt-0.5">Cap. {st.capacityL} L</div>
                </td>
                <td className="py-1.5 pl-2">
                  <div className="flex items-start justify-end gap-1 mb-1">
                    <div className="w-20 shrink-0">
                      <OptionalNumberInput aria-label={`${st.name} (L)`} className="text-right font-mono"
                        placeholder="0" max={st.capacityL}
                        value={stationLoad(loading.fuelL, st.name)}
                        onValueChange={v => onUpdate({ ...loading, fuelL: withStation(loading.fuelL, st.name, v) })} />
                    </div>
                    <span className="text-xs text-dim py-1.5">L</span>
                  </div>
                  <div className="text-right text-xs text-dim font-mono">{valKg.toFixed(1)} kg</div>
                </td>
              </tr>
            )
          })}

          <tr className="font-medium">
            <td className="pt-2 text-muted">Sous-total charges sèches</td>
            <td className="pt-2 text-right font-mono text-ink">{dryTotal.toFixed(1)} kg</td>
          </tr>

          {fuelStations.length === 0 && (
            <tr>
              <td colSpan={2} className="pt-2 text-xs text-amber">
                Aucune station carburant — le centrage ne varie pas avec le carburant
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </Card>
  )
}
