import type { TerrainPerfInputs } from '@/types/dossier'
import type { Wind } from '@/types/wind'
import type { Runway } from '@/types/aerodrome'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { WindInput } from '../../components/ui/WindInput'
import { applyRunway, bestRunway, withOptional } from '@/lib/perf'

interface Props {
  runways: Runway[]
  inputs: TerrainPerfInputs
  qnh: number
  temp: number
  pa: number
  da: number
  onUpdate: (inputs: TerrainPerfInputs) => void
}

export function AerodromeWeatherCard({ runways, inputs, qnh, temp, pa, da, onUpdate }: Props) {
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
            <Input label="QNH (hPa)" type="number" value={qnh === 0 ? '' : qnh} placeholder="0"
              onChange={e => onUpdate(withOptional(inputs, 'qnhHpa', e.target.value))} />
            <Input label="Temp (°C)" type="number" value={temp === 0 ? '' : temp} placeholder="0"
              onChange={e => onUpdate(withOptional(inputs, 'oatC', e.target.value))} />
          </div>
          <dl className="text-xs text-dim flex gap-4">
            <div className="flex gap-1"><dt>Alt pression</dt><dd className="font-mono text-ink">{Math.round(pa)} ft</dd></div>
            <div className="flex gap-1"><dt>Alt densité</dt><dd className="font-mono text-ink">{Math.round(da)} ft</dd></div>
          </dl>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-dim uppercase tracking-wider">Vent réel</p>
          <WindInput value={inputs.wind} onChange={updateWind} />
          {runways.length === 0 && (
            <Input label="Vent (kt) — manuel" type="number" value={inputs.manualHeadwindKt ?? ''} placeholder="0"
              hint="+face / −arrière"
              onChange={e => onUpdate(withOptional(inputs, 'manualHeadwindKt', e.target.value))} />
          )}
        </div>
      </div>
    </Card>
  )
}
