import type { Wind } from '@/types/dossier'

/**
 * Convertit un déplacement pointeur (relatif au centre du cadran) en Wind.
 * 0° = nord (haut), sens horaire. La distance est plafonnée à radiusPx.
 */
export function pointToWind(dx: number, dy: number, radiusPx: number, maxSpeedKt: number): Wind {
  const distance = Math.min(Math.sqrt(dx * dx + dy * dy), radiusPx)
  const directionDeg = Math.round(Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
  const speedKt = Math.round((distance / radiusPx) * maxSpeedKt)
  return { directionDeg, speedKt }
}

/** Inverse de pointToWind : position (x, y) relative au centre du cadran pour un Wind donné. */
export function windToPoint(wind: Wind, radiusPx: number, maxSpeedKt: number): { x: number; y: number } {
  const distance = (Math.min(wind.speedKt, maxSpeedKt) / maxSpeedKt) * radiusPx
  const angleRad = (wind.directionDeg * Math.PI) / 180
  return {
    x: Math.sin(angleRad) * distance,
    y: -Math.cos(angleRad) * distance,
  }
}
