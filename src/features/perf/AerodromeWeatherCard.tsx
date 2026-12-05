import type { TerrainPerfInputs } from '@/types/dossier'
import type { Wind } from '@/types/wind'
import type { Runway } from '@/types/aerodrome'
import { headwindKt } from '../../lib/aviation/coordinates'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { WindInput } from '../../components/ui/WindInput'

interface Props {
  runways: Runway[]
  inputs: TerrainPerfInputs
  qnh: number
  temp: number
  pa: number
  da: number
  onUpdate: (changes: Partial<TerrainPerfInputs>) => void
}

function bestRunway(runways: Runway[], wind: Wind): Runway {
  return runways.reduce((best, r) =>
    headwindKt(wind, r.headingMagDeg) > headwindKt(wind, best.headingMagDeg) ? r : best
  )
}

export function AerodromeWeatherCard({ runways, inputs, qnh, temp, pa, da, onUpdate }: Props) {
  const updateWind = (wind: Wind | null) => {
    if (wind && !inputs.selectedRunway && runways.length > 0) {
      const rwy = bestRunway(runways, wind)
      onUpdate({
        wind,
        selectedRunway: rwy.ident,
        windKt: headwindKt(wind, rwy.headingMagDeg),
        surface: rwy.surface,
        toda: rwy.todaM,
        lda: rwy.ldaM,
      })
      return
    }
    onUpdate({ wind })
  }

  return (
    <Card padding="md">
      <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">Conditions</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs text-dim uppercase tracking-wider">Météo</p>
          <div className="grid grid-cols-2 gap-2">
            <Input label="QNH (hPa)" type="number" value={qnh === 0 ? '' : qnh} placeholder="0"
              onChange={e => onUpdate({ qnh: e.target.value === '' ? 0 : Number(e.target.value) })} />
            <Input label="Temp (°C)" type="number" value={temp === 0 ? '' : temp} placeholder="0"
              onChange={e => onUpdate({ temp: e.target.value === '' ? 0 : Number(e.target.value) })} />
          </div>
          <dl className="text-xs text-dim flex gap-4">
            <div className="flex gap-1"><dt>Alt pression</dt><dd className="font-mono text-ink">{Math.round(pa)} ft</dd></div>
            <div className="flex gap-1"><dt>Alt densité</dt><dd className="font-mono text-ink">{Math.round(da)} ft</dd></div>
          </dl>
        </div>

        <div className="space-y-3">
          <p className="text-xs text-dim uppercase tracking-wider">Vent réel</p>
          <WindInput value={inputs.wind ?? undefined} onChange={wind => updateWind(wind ?? null)} />
          {runways.length === 0 && (
            <Input label="Vent (kt) — manuel" type="number" value={inputs.windKt === 0 ? '' : inputs.windKt} placeholder="0"
              hint="+face / −arrière"
              onChange={e => onUpdate({ windKt: e.target.value === '' ? 0 : Number(e.target.value) })} />
          )}
        </div>
      </div>
    </Card>
  )
}
