import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'
import { headwindKt, crosswindKt } from '@/lib/aviation/coordinates'
import { Card } from '@/components/ui/Card'
import { OptionalNumberInput } from '@/components/ui/NumberInput'
import { applyRunway } from '@/lib/perf'

interface Props {
  title: string
  runways: Runway[]
  inputs: TerrainPerfInputs
  /** Elevation of the aerodrome in the base, shown as a hint; undefined when unknown. */
  aerodromeElevationFt?: number
  onUpdate: (inputs: TerrainPerfInputs) => void
  onEditReferential: () => void
}

export function AerodromeTerrainCard({
  title, runways, inputs, aerodromeElevationFt, onUpdate, onEditReferential,
}: Props) {
  const updateOptional = (key: 'elevationFt' | 'todaM' | 'ldaM', value: number | undefined) => {
    const next: TerrainPerfInputs = { ...inputs }
    if (value === undefined) delete next[key]
    else next[key] = value
    onUpdate(next)
  }

  const handleRunwaySelect = (ident: string) => {
    const rwy = runways.find(r => r.ident === ident)
    if (!rwy) return
    onUpdate(applyRunway(inputs, rwy))
  }

  return (
    <Card padding="md">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">{title}</h2>
        <button type="button" aria-label="Éditer référentiel" onClick={onEditReferential}
          className="text-dim hover:text-amber text-sm">
          <span aria-hidden="true">✏️</span>
        </button>
      </div>

      {runways.length > 0 && (
        <div className="mb-4">
          <label className="text-xs font-medium text-muted uppercase tracking-wide block mb-1">
            Piste active
          </label>
          <div className="flex gap-2 flex-wrap">
            {runways.map(rwy => {
              const hw = inputs.wind ? headwindKt(inputs.wind, rwy.headingMagDeg) : 0
              const xw = inputs.wind ? crosswindKt(inputs.wind, rwy.headingMagDeg) : 0
              return (
                <button
                  key={rwy.ident}
                  type="button"
                  onClick={() => handleRunwaySelect(rwy.ident)}
                  className={`px-3 py-1 rounded text-xs border transition-colors ${
                    inputs.selectedRunway === rwy.ident
                      ? 'border-amber text-amber bg-amber/10'
                      : 'border-line text-muted hover:border-muted'
                  }`}
                >
                  {rwy.ident} ({rwy.headingMagDeg}° — {hw >= 0 ? '+' : ''}{hw}kt face / {Math.abs(xw)}kt trav.{xw !== 0 ? (xw > 0 ? ' D' : ' G') : ''})
                </button>
              )
            })}
          </div>
          {inputs.wind && !runways.some(r => r.ident === inputs.selectedRunway) && (
            <p className="text-sm text-amber mt-2">Choisir une piste active</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <OptionalNumberInput label="Élév. (ft)" className="text-right" min={-1500} max={15000}
          placeholder={aerodromeElevationFt === undefined ? '' : String(aerodromeElevationFt)}
          value={inputs.elevationFt} onValueChange={v => updateOptional('elevationFt', v)} />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Surface</label>
          <button type="button"
            onClick={() => onUpdate({ ...inputs, surface: inputs.surface === 'hard' ? 'grass' : 'hard' })}
            className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${
              inputs.surface === 'hard'
                ? 'border-amber text-amber bg-amber/10'
                : 'border-green text-green bg-green/10'
            }`}>
            {inputs.surface === 'hard' ? 'Dur' : 'Herbe'}
          </button>
        </div>
        <OptionalNumberInput label="TODA (m)" className="text-right" placeholder="optionnel"
          value={inputs.todaM} onValueChange={v => updateOptional('todaM', v)} />
        <OptionalNumberInput label="LDA (m)" className="text-right" placeholder="optionnel"
          value={inputs.ldaM} onValueChange={v => updateOptional('ldaM', v)} />
      </div>
    </Card>
  )
}
