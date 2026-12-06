import type { TerrainPerfInputs } from '@/types/dossier'
import type { Runway } from '@/types/aerodrome'
import type { Wind } from '@/types/wind'
import { headwindKt } from '@/lib/aviation/coordinates'
import { isWind } from '@/lib/wind'
import { isRecord } from '@/utils/guards'

/** Hard surface, nothing entered: calm wind, standard atmosphere, aerodrome elevation. */
export function createTerrainPerfInputs(): TerrainPerfInputs {
  return { surface: 'hard' }
}

const KNOWN_KEYS = new Set([
  'surface', 'wind', 'manualHeadwindKt', 'selectedRunway', 'todaM', 'ldaM', 'elevationFt', 'qnhHpa', 'oatC',
])

/** Absent, or a finite number. */
function isOptionalFinite(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value))
}

/**
 * Structural guard for untrusted data (stored or imported dossier). Strict: a key outside the
 * current shape (the old `windKt`, `toda`, `wind: null`…) makes the whole value invalid.
 */
export function isTerrainPerfInputs(value: unknown): value is TerrainPerfInputs {
  return (
    isRecord(value) &&
    Object.keys(value).every(key => KNOWN_KEYS.has(key)) &&
    (value.surface === 'hard' || value.surface === 'grass') &&
    (value.wind === undefined || isWind(value.wind)) &&
    (value.selectedRunway === undefined || typeof value.selectedRunway === 'string') &&
    isOptionalFinite(value.manualHeadwindKt) &&
    isOptionalFinite(value.todaM) &&
    isOptionalFinite(value.ldaM) &&
    isOptionalFinite(value.elevationFt) &&
    isOptionalFinite(value.qnhHpa) &&
    isOptionalFinite(value.oatC)
  )
}

/**
 * Headwind component for the performance calculation (positive = headwind). With known runways:
 * the real wind along the selected runway, 0 when either is missing. Without any known runway:
 * the manual entry, 0 when absent.
 */
export function headwindForPerfKt(inputs: TerrainPerfInputs, runways: Runway[]): number {
  if (runways.length === 0) return inputs.manualHeadwindKt ?? 0
  const runway = runways.find(r => r.ident === inputs.selectedRunway)
  if (!inputs.wind || !runway) return 0
  return headwindKt(inputs.wind, runway.headingMagDeg)
}

/** Selects the runway and copies its surface and distances; a distance the runway lacks is removed. */
export function applyRunway(inputs: TerrainPerfInputs, runway: Runway): TerrainPerfInputs {
  const next: TerrainPerfInputs = { ...inputs }
  delete next.todaM
  delete next.ldaM
  return {
    ...next,
    selectedRunway: runway.ident,
    surface: runway.surface,
    ...(runway.todaM !== undefined && { todaM: runway.todaM }),
    ...(runway.ldaM !== undefined && { ldaM: runway.ldaM }),
  }
}

/** The runway with the best headwind for this wind. `runways` must not be empty. */
export function bestRunway(runways: Runway[], wind: Wind): Runway {
  return runways.reduce((best, r) =>
    headwindKt(wind, r.headingMagDeg) > headwindKt(wind, best.headingMagDeg) ? r : best,
  )
}

type OptionalNumberKey = 'manualHeadwindKt' | 'todaM' | 'ldaM' | 'elevationFt' | 'qnhHpa' | 'oatC'

/** Sets an optional number from typed text; empty or non-numeric text removes the key (never stores NaN). */
export function withOptional(inputs: TerrainPerfInputs, key: OptionalNumberKey, text: string): TerrainPerfInputs {
  const next: TerrainPerfInputs = { ...inputs }
  const value = text.trim() === '' ? NaN : Number(text)
  if (Number.isFinite(value)) next[key] = value
  else delete next[key]
  return next
}
