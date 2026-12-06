import type { TerrainPerfInputs } from '@/types/dossier'
import type { Wind } from '@/types/wind'
import type { Runway } from '@/types/aerodrome'
import { Card } from '@/components/ui/Card'
import { OptionalNumberInput } from '@/components/ui/NumberInput'
import { WindInput } from '@/components/ui/WindInput'
import { applyRunway, bestRunway } from '@/lib/perf'

interface Props {
  runways: Runway[]
  inputs: TerrainPerfInputs
  /** Unknown (undefined) while the elevation is unknown. */
  pa?: number
  da?: number
  onUpdate: (inputs: TerrainPerfInputs) => void
}

export function AerodromeWeatherCard({ runways, inputs, pa, da, onUpdate }: Props) {
  const updateOptional = (key: 'qnhHpa' | 'oatC' | 'manualHeadwindKt', value: number | undefined) => {
    const next: TerrainPerfInputs = { ...inputs }
    if (value === undefined) delete next[key]
    else next[key] = value
    onUpdate(next)
  }

  const updateWind = (wind: Wind | undefined) => {
    const rest: TerrainPerfInputs = { ...inputs }
    delete rest.wind
    if (!wind) {
      onUpdate(rest)
      return
    }
    const withWind: TerrainPerfInputs = { ...rest, wind }
    // First wind on an aerodrome with runways: pick the best one.
    onUpdate(!inputs.selectedRunway && runways.length > 0
      ? applyRunway(withWind, bestRunway(runways, wind))
      : withWind)
  }

  return (
    <Card padding="md">
      <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">Conditions</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs text-dim uppercase tracking-wider">Météo</p>
          <div className="grid grid-cols-2 gap-2">
            <OptionalNumberInput label="QNH (hPa)" className="text-right" placeholder="1013" min={800} max={1100}
              value={inputs.qnhHpa} onValueChange={v => updateOptional('qnhHpa', v)} />
            <OptionalNumberInput label="Temp (°C)" className="text-right" placeholder="15" min={-60} max={60}
              value={inputs.oatC} onValueChange={v => updateOptional('oatC', v)} />
          </div>
          <dl className="text-xs text-dim flex gap-4">
            <div className="flex gap-1"><dt>Alt pression</dt><dd className="font-mono text-ink">{pa === undefined ? '—' : `${Math.round(pa)} ft`}</dd></div>
            <div className="flex gap-1"><dt>Alt densité</dt><dd className="font-mono text-ink">{da === undefined ? '—' : `${Math.round(da)} ft`}</dd></div>
          </dl>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-dim uppercase tracking-wider">Vent réel</p>
          <WindInput value={inputs.wind} onChange={updateWind} />
          {runways.length === 0 && (
            <OptionalNumberInput label="Vent (kt) — manuel" className="text-right" placeholder="0" hint="+face / −arrière" min={-50} max={50}
              value={inputs.manualHeadwindKt} onValueChange={v => updateOptional('manualHeadwindKt', v)} />
          )}
        </div>
      </div>
    </Card>
  )
}
