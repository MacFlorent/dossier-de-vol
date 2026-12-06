import type { WbPoint } from '@/types/aircraft'
import { niceTicks } from '@/lib/format/axisTicks'

export function EnvelopeChart({
  points,
  zeroFuel,
  current,
  full,
}: {
  points: WbPoint[]
  zeroFuel: { weightKg: number; cgMm: number } | null
  current: { weightKg: number; cgMm: number } | null
  full: { weightKg: number; cgMm: number } | null
}) {
  if (points.length < 3) {
    return (
      <p className="text-xs text-dim">Enveloppe non définie</p>
    )
  }

  const width = 640
  const height = 400
  const pad = 56

  const allWeights = [points.map(p => p.weightKg), [zeroFuel?.weightKg, current?.weightKg, full?.weightKg]]
    .flat()
    .filter((w): w is number => w !== undefined && w !== null)
  const allCgs = [points.map(p => p.armMm), [zeroFuel?.cgMm, current?.cgMm, full?.cgMm]]
    .flat()
    .filter((c): c is number => c !== undefined && c !== null)

  const minW = Math.min(...allWeights)
  const maxW = Math.max(...allWeights)
  const minCg = Math.min(...allCgs)
  const maxCg = Math.max(...allCgs)

  const wTicks = niceTicks(minW, maxW, 5)
  const cgTicks = niceTicks(minCg, maxCg, 5)
  const scaleMinW = Math.min(minW, wTicks[0])
  const scaleMaxW = Math.max(maxW, wTicks[wTicks.length - 1])
  const scaleMinCg = Math.min(minCg, cgTicks[0])
  const scaleMaxCg = Math.max(maxCg, cgTicks[cgTicks.length - 1])

  const wRange = scaleMaxW - scaleMinW || 1
  const cgRange = scaleMaxCg - scaleMinCg || 1

  const scaleX = (cg: number) => pad + ((cg - scaleMinCg) / cgRange) * (width - pad - 16)
  const scaleY = (w: number) => height - pad - ((w - scaleMinW) / wRange) * (height - pad - 16)

  const pathD =
    points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(p.armMm).toFixed(1)} ${scaleY(p.weightKg).toFixed(1)}`)
      .join(' ') + ' Z'

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-3xl mx-auto" role="img" aria-label="Enveloppe de centrage">
        {wTicks.map(w => (
          <line key={`gw-${w}`} x1={pad} y1={scaleY(w)} x2={width - 16} y2={scaleY(w)} stroke="var(--color-line)" strokeWidth="1" />
        ))}
        {cgTicks.map(cg => (
          <line key={`gc-${cg}`} x1={scaleX(cg)} y1={16} x2={scaleX(cg)} y2={height - pad} stroke="var(--color-line)" strokeWidth="1" />
        ))}

        <line x1={pad} y1={16} x2={pad} y2={height - pad} stroke="var(--color-dim)" strokeWidth="1.5" />
        <line x1={pad} y1={height - pad} x2={width - 16} y2={height - pad} stroke="var(--color-dim)" strokeWidth="1.5" />

        {wTicks.map(w => (
          <text key={`tw-${w}`} x={pad - 8} y={scaleY(w) + 3} textAnchor="end" fontSize="11" fill="var(--color-dim)">{w}</text>
        ))}
        {cgTicks.map(cg => (
          <text key={`tc-${cg}`} x={scaleX(cg)} y={height - pad + 16} textAnchor="middle" fontSize="11" fill="var(--color-dim)">{cg}</text>
        ))}

        <text x={12} y={12} fontSize="11" fill="var(--color-muted)">Masse (kg)</text>
        <text x={width - 16} y={height - 8} textAnchor="end" fontSize="11" fill="var(--color-muted)">CG (mm)</text>

        <path
          d={pathD}
          fill="color-mix(in srgb, var(--color-amber) 12%, transparent)"
          stroke="var(--color-amber)"
          strokeWidth="1.5"
        />

        {zeroFuel && full && (
          <line
            x1={scaleX(zeroFuel.cgMm)} y1={scaleY(zeroFuel.weightKg)}
            x2={scaleX(full.cgMm)} y2={scaleY(full.weightKg)}
            stroke="var(--color-dim)" strokeWidth="1.5" strokeDasharray="4,3"
          />
        )}

        {zeroFuel && (
          <circle cx={scaleX(zeroFuel.cgMm)} cy={scaleY(zeroFuel.weightKg)} r="6" fill="none" stroke="var(--color-blue)" strokeWidth="2" />
        )}
        {full && (
          <circle cx={scaleX(full.cgMm)} cy={scaleY(full.weightKg)} r="6" fill="none" stroke="var(--color-green)" strokeWidth="2" />
        )}
        {current && (
          <circle cx={scaleX(current.cgMm)} cy={scaleY(current.weightKg)} r="8" fill="var(--color-ink)" stroke="var(--color-card)" strokeWidth="2" />
        )}
      </svg>

      <div className="flex flex-wrap gap-4 justify-center mt-2 text-xs text-dim" data-testid="wb-graph-legend">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full border-2" style={{ borderColor: 'var(--color-blue)' }} />
          Sans carburant
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: 'var(--color-ink)' }} />
          Actuel
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full border-2" style={{ borderColor: 'var(--color-green)' }} />
          Plein carburant
        </span>
      </div>
    </div>
  )
}
