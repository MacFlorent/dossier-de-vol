import { useState } from 'react'
import type { PerformanceTable } from '@/types/aircraft'

function parseTable(json: string): PerformanceTable | undefined {
  try {
    const parsed = JSON.parse(json)
    const arrays = [parsed?.weightsKg, parsed?.pressureAltitudesFt, parsed?.oatsC, parsed?.valuesM]
    // Non empty arrays only: the preview indexes them while the user is still typing.
    if (arrays.every((a) => Array.isArray(a) && a.length > 0)) {
      return parsed as PerformanceTable
    }
  } catch {
    // Invalid JSON: nothing to draw, the live validation reports it.
  }
  return undefined
}

/** The JSON is user text: anything but a number is shown as a dash (never rendered as a React child). */
const cell = (v: unknown) => (typeof v === 'number' ? v : '—')

/** Read-only grid of a performance table (one OAT column at a time), drawn from its JSON text. */
export function PerfTablePreview({ json }: { json: string }) {
  const [oatIdx, setOatIdx] = useState(0)
  const t = parseTable(json)
  if (!t) return null

  const safeIdx = Math.min(oatIdx, t.oatsC.length - 1)
  const grass = t.grassValuesM
  const isDelta = t.oatAxis === 'isa_delta'

  const oatLabel = (oat: number) => (isDelta ? `ΔT ${oat >= 0 ? '+' : ''}${oat}°C` : `${oat}°C`)

  return (
    <div className="mt-2 overflow-x-auto">
      <div className="flex gap-1 mb-2 flex-wrap">
        {t.oatsC.map((oat, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOatIdx(i)}
            className={`text-xs px-2 py-0.5 rounded border transition-colors ${
              i === safeIdx ? 'border-amber text-amber bg-amber/10' : 'border-line text-dim'
            }`}
          >
            {oatLabel(oat)}
          </button>
        ))}
      </div>
      <table className="text-xs font-mono border-collapse">
        <thead>
          <tr>
            <th className="text-right pr-4 pb-1 text-dim font-normal">PA (ft)</th>
            {t.weightsKg.map((w) =>
              grass ? (
                <th key={w} colSpan={2} className="text-center px-3 pb-0 text-dim font-normal">{w} kg</th>
              ) : (
                <th key={w} className="text-right px-3 pb-1 text-dim font-normal">{w} kg</th>
              ),
            )}
          </tr>
          {grass && (
            <tr>
              <th className="pr-4 pb-1" />
              {t.weightsKg.flatMap((_, wi) => [
                <th key={`${wi}-dur`} className="text-right px-2 pb-1 text-dim font-normal">Dur</th>,
                <th key={`${wi}-herbe`} className="text-right px-2 pb-1 text-dim font-normal">Herbe</th>,
              ])}
            </tr>
          )}
        </thead>
        <tbody>
          {t.pressureAltitudesFt.map((pa, pi) => (
            <tr key={pi} className="border-t border-line">
              <td className="text-right pr-4 py-1 text-muted">{pa}</td>
              {grass
                ? t.weightsKg.flatMap((_, wi) => [
                    <td key={`${wi}-dur`} className="text-right px-2 py-1 text-ink">
                      {cell(t.valuesM[wi]?.[pi]?.[safeIdx])}
                    </td>,
                    <td key={`${wi}-herbe`} className="text-right px-2 py-1 text-dim">
                      {cell(grass[wi]?.[pi]?.[safeIdx])}
                    </td>,
                  ])
                : t.weightsKg.map((_, wi) => (
                    <td key={wi} className="text-right px-3 py-1 text-ink">
                      {cell(t.valuesM[wi]?.[pi]?.[safeIdx])}
                    </td>
                  ))}
            </tr>
          ))}
        </tbody>
      </table>
      {t.grassFactor && !grass && <p className="text-xs text-dim mt-1">↳ Herbe = Dur × {t.grassFactor}</p>}
    </div>
  )
}
