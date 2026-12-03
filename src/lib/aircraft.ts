import type { Aircraft } from '@/types/aircraft'

export function normalizeRegistration(registration: string): string {
  return registration.trim().toUpperCase()
}

/** The only way to display an aircraft: "F-BPCT · DR400-120". */
export function aircraftLabel(aircraft: Pick<Aircraft, 'registration' | 'type'>): string {
  const parts = [aircraft.registration, aircraft.type].filter((part) => part !== '')
  return parts.length > 0 ? parts.join(' · ') : 'Avion sans immatriculation'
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

function isNumArray(value: unknown): boolean {
  return isArrayOf(value, isNum)
}

function isNumCube(value: unknown): boolean {
  return isArrayOf(value, (plane) => isArrayOf(plane, isNumArray))
}

function isWbPoint(value: unknown): boolean {
  return isRecord(value) && isNum(value.weightKg) && isNum(value.armMm)
}

function isStation(value: unknown): boolean {
  if (!isRecord(value) || typeof value.name !== 'string' || !isNum(value.armMm)) return false
  if (value.kind === 'dry') return true
  return value.kind === 'fuel' && isNum(value.capacityL)
}

function isWb(value: unknown): boolean {
  return (
    isRecord(value) &&
    isWbPoint(value.emptyWeightPoint) &&
    isArrayOf(value.envelopePoints, isWbPoint) &&
    isArrayOf(value.stations, isStation)
  )
}

function isRegime(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.label === 'string' &&
    isNum(value.tasKt) &&
    isNum(value.fuelBurnLH)
  )
}

function isWindCorrection(value: unknown): boolean {
  return isRecord(value) && isNum(value.speedKt) && isNum(value.factor)
}

function isPerformanceTable(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    isNumArray(value.weightsKg) &&
    isNumArray(value.pressureAltitudesFt) &&
    isNumArray(value.oatsC) &&
    isNumCube(value.valuesM) &&
    isOptional(value.oatAxis, (v) => v === 'absolute' || v === 'isa_delta') &&
    isOptional(value.grassValuesM, isNumCube) &&
    isOptional(value.grassFactor, isNum) &&
    isOptional(value.weightCorrection, (v) => v === 'interpolate' || v === 'quadratic') &&
    isOptional(value.referenceWeightKg, isNum) &&
    isOptional(value.weightCorrectionDivisorKg, isNum) &&
    isOptional(value.windCorrections, (v) => isArrayOf(v, isWindCorrection)) &&
    isOptional(value.headwindFactor, isNum) &&
    isOptional(value.tailwindFactor, isNum)
  )
}

function isPerformance(value: unknown): boolean {
  return (
    isRecord(value) &&
    isOptional(value.takeoff, isPerformanceTable) &&
    isOptional(value.landing, isPerformanceTable)
  )
}

/**
 * Structural guard for untrusted data (imported file, JSON template, stored snapshot).
 * Checks shapes and finite numbers only; axis order and table dimensions are checked
 * elsewhere. Extra keys are accepted (a dossier snapshot adds `snapshotAt`).
 */
export function isAircraft(value: unknown): value is Aircraft {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.registration === 'string' &&
    typeof value.type === 'string' &&
    isArrayOf(value.regimes, isRegime) &&
    isOptional(value.wb, isWb) &&
    isOptional(value.performance, isPerformance)
  )
}
