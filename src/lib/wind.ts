import type { Wind } from '@/types/wind'

export function isWind(value: unknown): value is Wind {
  if (typeof value !== 'object' || value === null) return false
  const { directionDeg, speedKt } = value as Record<string, unknown>
  return Number.isFinite(directionDeg) && Number.isFinite(speedKt)
}
