import {
  AERODROME_ROLES,
  type CompleteBranch, type CompleteSegment, type FlightAerodrome, type FlightBranch,
  type FlightSegment, type FlightSegmentRole,
} from '@/types/dossier'
import { isWind } from '@/lib/wind'
import { normalizeIcao } from '@/lib/aerodrome'
import { isRecord } from '@/lib/utils/guards'

/** A segment without distance, heading nor wind: they stay absent until entered. */
export function createSegment(role: FlightSegmentRole, name: string): FlightSegment {
  return { id: crypto.randomUUID(), role, name }
}

/** A branch with one empty en-route segment named "Vol". */
export function createBranch(label: string): FlightBranch {
  return {
    id: crypto.randomUUID(),
    label,
    aerodromes: [],
    segments: [createSegment('ENROUTE', 'Vol')],
    notes: '',
  }
}

const SEGMENT_ROLES: readonly FlightSegmentRole[] = ['ENROUTE', 'ALTERNATE']

/** Absent, or a finite number. */
function isOptionalNum(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value))
}

function isAerodrome(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    !('identifier' in value) &&          // old shape: refused explicitly
    typeof value.icao === 'string' &&
    (AERODROME_ROLES as readonly unknown[]).includes(value.role)
  )
}

function isSegment(value: unknown): value is FlightSegment {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    SEGMENT_ROLES.includes(value.role as FlightSegmentRole) &&
    typeof value.name === 'string' &&
    !('headingMag' in value) &&          // old shape: refused explicitly
    isOptionalNum(value.distanceNm) &&
    isOptionalNum(value.headingMagDeg) &&
    (value.wind === undefined || isWind(value.wind))
  )
}

/**
 * Structural guard for untrusted data (stored or imported dossier): the whole branch shape,
 * with at least one ENROUTE segment and at most one ALTERNATE.
 */
export function isFlightBranch(value: unknown): value is FlightBranch {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.label !== 'string' ||
    typeof value.notes !== 'string' ||
    !Array.isArray(value.aerodromes) || !value.aerodromes.every(isAerodrome) ||
    !Array.isArray(value.segments) || !value.segments.every(isSegment)
  ) return false
  const segments: FlightSegment[] = value.segments
  return (
    segments.some(s => s.role === 'ENROUTE') &&
    segments.filter(s => s.role === 'ALTERNATE').length <= 1
  )
}

/** Distance and heading both entered. */
export function isSegmentComplete(s: FlightSegment): s is CompleteSegment {
  return s.distanceNm !== undefined && s.headingMagDeg !== undefined
}

/** The branch typed as complete, or undefined when a segment (alternate included) is incomplete. */
export function completeBranch(b: FlightBranch): CompleteBranch | undefined {
  const segments = b.segments.filter(isSegmentComplete)
  return segments.length === b.segments.length ? { ...b, segments } : undefined
}

/** Sum of the ENROUTE distances, or undefined when one of them is missing. ALTERNATE excluded. */
export function enrouteDistanceNm(b: FlightBranch): number | undefined {
  let total = 0
  for (const s of b.segments) {
    if (s.role !== 'ENROUTE') continue
    if (s.distanceNm === undefined) return undefined
    total += s.distanceNm
  }
  return total
}

/** Adds an empty ENROUTE segment before the ALTERNATE one if any, else at the end. */
export function addEnrouteSegment(b: FlightBranch): FlightBranch {
  const segment = createSegment('ENROUTE', '')
  const altIdx = b.segments.findIndex(s => s.role === 'ALTERNATE')
  const segments = [...b.segments]
  segments.splice(altIdx >= 0 ? altIdx : segments.length, 0, segment)
  return { ...b, segments }
}

/** Removes a segment; the ALTERNATE and the last ENROUTE are kept (the branch is returned as is). */
export function removeSegment(b: FlightBranch, segmentId: string): FlightBranch {
  const segment = b.segments.find(s => s.id === segmentId)
  if (!segment || segment.role === 'ALTERNATE') return b
  if (b.segments.filter(s => s.role === 'ENROUTE').length <= 1) return b
  return { ...b, segments: b.segments.filter(s => s.id !== segmentId) }
}

/** Swaps an ENROUTE segment with its previous (-1) or next (1) ENROUTE neighbour. */
export function moveSegment(b: FlightBranch, segmentId: string, dir: -1 | 1): FlightBranch {
  const enroute = b.segments.filter(s => s.role === 'ENROUTE')
  const idx = enroute.findIndex(s => s.id === segmentId)
  const neighbour = enroute[idx + dir]
  if (idx < 0 || !neighbour) return b
  const segments = [...b.segments]
  const i = segments.findIndex(s => s.id === segmentId)
  const j = segments.findIndex(s => s.id === neighbour.id)
  ;[segments[i], segments[j]] = [segments[j], segments[i]]
  return { ...b, segments }
}

/** Replaces the segment with the same id. */
export function replaceSegment(b: FlightBranch, segment: FlightSegment): FlightBranch {
  return { ...b, segments: b.segments.map(s => (s.id === segment.id ? segment : s)) }
}

/** Keeps exactly one ALTERNATE segment while an ALTERNATE aerodrome exists, none otherwise. */
export function syncAlternateSegment(b: FlightBranch): FlightBranch {
  const hasAlternate = b.aerodromes.some(a => a.role === 'ALTERNATE')
  const hasAltSeg = b.segments.some(s => s.role === 'ALTERNATE')
  if (hasAlternate && !hasAltSeg) {
    return { ...b, segments: [...b.segments, createSegment('ALTERNATE', 'Déroutement')] }
  }
  if (!hasAlternate && hasAltSeg) {
    return { ...b, segments: b.segments.filter(s => s.role !== 'ALTERNATE') }
  }
  return b
}

/** Adds an aerodrome (ICAO normalized) and syncs the ALTERNATE segment. */
export function addAerodrome(b: FlightBranch, icao: string, role: FlightAerodrome['role']): FlightBranch {
  const aerodrome: FlightAerodrome = { id: crypto.randomUUID(), icao: normalizeIcao(icao), role }
  return syncAlternateSegment({ ...b, aerodromes: [...b.aerodromes, aerodrome] })
}

export function removeAerodrome(b: FlightBranch, aerodromeId: string): FlightBranch {
  return syncAlternateSegment({ ...b, aerodromes: b.aerodromes.filter(a => a.id !== aerodromeId) })
}

/** Moves the aerodrome to the next role of the cycle (DEP, ARR, ALTERNATE, OVERFLY, then DEP again). */
export function cycleAerodromeRole(b: FlightBranch, aerodromeId: string): FlightBranch {
  const next = (role: FlightAerodrome['role']) =>
    AERODROME_ROLES[(AERODROME_ROLES.indexOf(role) + 1) % AERODROME_ROLES.length]
  const aerodromes = b.aerodromes.map(a => (a.id === aerodromeId ? { ...a, role: next(a.role) } : a))
  return syncAlternateSegment({ ...b, aerodromes })
}
