import { isEnvelope } from './aircraftForm'

/** Mini SVG of the W&B envelope, drawn from the envelope JSON text; nothing while it is unreadable. */
export function EnvelopePreview({ json }: { json: string }) {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  if (!isEnvelope(parsed)) return null
  const points = parsed

  const width = 300
  const height = 180
  const pad = 30
  const arms = points.map((p) => p.armMm)
  const weights = points.map((p) => p.weightKg)
  const minArm = Math.min(...arms)
  const maxArm = Math.max(...arms)
  const minW = Math.min(...weights)
  const maxW = Math.max(...weights)
  const armRange = maxArm - minArm || 1
  const wRange = maxW - minW || 1

  const sx = (arm: number) => pad + ((arm - minArm) / armRange) * (width - 2 * pad)
  const sy = (w: number) => height - pad - ((w - minW) / wRange) * (height - 2 * pad)
  const d =
    points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.armMm).toFixed(1)} ${sy(p.weightKg).toFixed(1)}`).join(' ') +
    ' Z'

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-xs mt-2 border border-line rounded">
      <path
        d={d}
        fill="color-mix(in srgb, var(--color-amber) 12%, transparent)"
        stroke="var(--color-amber)"
        strokeWidth="1.5"
      />
      <text x={pad} y={height - 4} fontSize="8" fill="var(--color-dim)">{minArm} mm</text>
      <text x={width - pad - 24} y={height - 4} fontSize="8" fill="var(--color-dim)">{maxArm} mm</text>
      <text x={2} y={pad + 4} fontSize="8" fill="var(--color-dim)">{maxW} kg</text>
      <text x={2} y={height - pad} fontSize="8" fill="var(--color-dim)">{minW} kg</text>
    </svg>
  )
}
