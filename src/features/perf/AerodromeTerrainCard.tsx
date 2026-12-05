import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'
import { headwindKt, crosswindKt } from '../../lib/aviation/coordinates'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'

interface Props {
  title: string
  runways: Runway[]
  inputs: TerrainPerfInputs
  elevation: number
  onUpdate: (changes: Partial<TerrainPerfInputs>) => void
  onEditReferential: () => void
}

export function AerodromeTerrainCard({
  title, runways, inputs, elevation, onUpdate, onEditReferential,
}: Props) {
  const handleRunwaySelect = (ident: string) => {
    const rwy = runways.find(r => r.ident === ident)
    if (!rwy) return
    const wkt = inputs.wind ? headwindKt(inputs.wind, rwy.headingMagDeg) : inputs.windKt
    onUpdate({ selectedRunway: ident, windKt: wkt, surface: rwy.surface, toda: rwy.todaM, lda: rwy.ldaM })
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
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Input label="Élév. (ft)" type="number" value={elevation === 0 ? '' : elevation} placeholder="0"
          onChange={e => onUpdate({ elevation: e.target.value === '' ? 0 : Number(e.target.value) })} />
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted uppercase tracking-wide">Surface</label>
          <button type="button"
            onClick={() => onUpdate({ surface: inputs.surface === 'hard' ? 'grass' : 'hard' })}
            className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${
              inputs.surface === 'hard'
                ? 'border-amber text-amber bg-amber/10'
                : 'border-green text-green bg-green/10'
            }`}>
            {inputs.surface === 'hard' ? 'Dur' : 'Herbe'}
          </button>
        </div>
        <Input label="TODA (m)" type="number" value={inputs.toda ?? ''} placeholder="optionnel"
          onChange={e => onUpdate({ toda: e.target.value === '' ? undefined : Number(e.target.value) })} />
        <Input label="LDA (m)" type="number" value={inputs.lda ?? ''} placeholder="optionnel"
          onChange={e => onUpdate({ lda: e.target.value === '' ? undefined : Number(e.target.value) })} />
      </div>
    </Card>
  )
}
