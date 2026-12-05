import type { Aerodrome } from '@/types/aerodrome'

/** The key of an aerodrome: no space, uppercase. */
export function normalizeIcao(icao: string): string {
  return icao.replace(/\s+/g, '').toUpperCase()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isArrayOf(value: unknown, guard: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.every(guard)
}

function isOptional(value: unknown, guard: (v: unknown) => boolean): boolean {
  return value === undefined || guard(value)
}

function isPosition(value: unknown): boolean {
  return isRecord(value) && isNum(value.latDeg) && isNum(value.lonDeg)
}

function isRunway(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.ident === 'string' &&
    isNum(value.headingMagDeg) &&
    (value.surface === 'hard' || value.surface === 'grass') &&
    isOptional(value.lengthFt, isNum) &&
    isOptional(value.todaM, isNum) &&
    isOptional(value.ldaM, isNum)
  )
}

function isFrequency(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.type === 'string' &&
    typeof value.description === 'string' &&
    isNum(value.frequencyMhz)
  )
}

/**
 * Structural guard for untrusted data (imported file, stored record). Checks shapes and
 * finite numbers only. Extra keys are accepted.
 */
export function isAerodrome(value: unknown): value is Aerodrome {
  return (
    isRecord(value) &&
    typeof value.icao === 'string' &&
    typeof value.name === 'string' &&
    isOptional(value.position, isPosition) &&
    isOptional(value.elevationFt, isNum) &&
    isArrayOf(value.runways, isRunway) &&
    isArrayOf(value.frequencies, isFrequency) &&
    typeof value.updatedAt === 'string'
  )
}
