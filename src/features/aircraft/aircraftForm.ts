// Form model of the aircraft editor. Numeric fields are kept as text ('' = absent) so that
// the user can type freely; formToAircraft is the single place where text becomes a typed
// Aircraft, or a list of French error messages. Pure functions, easy to test.
import { isAircraft, normalizeRegistration } from '@/lib/aircraft'
import { validatePerformanceTable } from '@/lib/aviation/perfTableValidation'
import type {
  Aircraft,
  AircraftRegime,
  AircraftWb,
  AircraftWbStation,
  PerformanceTable,
  WbPoint,
} from '@/types/aircraft'

export interface RegimeForm {
  label: string
  tasKt: string
  fuelBurnLH: string
}

export interface StationForm {
  name: string
  armMm: string
  kind: 'dry' | 'fuel'
  capacityL: string
}

export interface AircraftForm {
  registration: string
  type: string
  regimes: RegimeForm[]
  emptyWeightKg: string
  emptyArmMm: string
  stations: StationForm[]
  envelopeJson: string
  takeoffJson: string
  landingJson: string
}

export type FormResult = { aircraft: Aircraft; errors: [] } | { aircraft?: undefined; errors: string[] }

export function emptyAircraftForm(): AircraftForm {
  return {
    registration: '',
    type: '',
    regimes: [],
    emptyWeightKg: '',
    emptyArmMm: '',
    stations: [],
    envelopeJson: '',
    takeoffJson: '',
    landingJson: '',
  }
}

const toJson = (value: unknown): string => (value === undefined ? '' : JSON.stringify(value, null, 2))

export function aircraftToForm(aircraft: Aircraft): AircraftForm {
  return {
    registration: aircraft.registration,
    type: aircraft.type,
    regimes: aircraft.regimes.map((r) => ({
      label: r.label,
      tasKt: String(r.tasKt),
      fuelBurnLH: String(r.fuelBurnLH),
    })),
    emptyWeightKg: aircraft.wb ? String(aircraft.wb.emptyWeightPoint.weightKg) : '',
    emptyArmMm: aircraft.wb ? String(aircraft.wb.emptyWeightPoint.armMm) : '',
    stations: (aircraft.wb?.stations ?? []).map((s) => ({
      name: s.name,
      armMm: String(s.armMm),
      kind: s.kind,
      capacityL: s.kind === 'fuel' ? String(s.capacityL) : '',
    })),
    envelopeJson: toJson(aircraft.wb?.envelopePoints),
    takeoffJson: toJson(aircraft.performance?.takeoff),
    landingJson: toJson(aircraft.performance?.landing),
  }
}

type Parsed = { value: number } | { value?: undefined; invalid?: true }

/** '' or spaces: absent. Decimal comma accepted. Anything else non numeric: invalid. */
export function parseNumber(text: string): Parsed {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return {}
  const value = Number(trimmed)
  return Number.isFinite(value) ? { value } : { invalid: true }
}

export const isBlank = (text: string) => text.trim() === ''

function parseRegimes(rows: RegimeForm[], errors: string[]): AircraftRegime[] {
  const regimes: AircraftRegime[] = []
  rows.forEach((row, index) => {
    if (isBlank(row.label) && isBlank(row.tasKt) && isBlank(row.fuelBurnLH)) return
    const where = `Régime ${index + 1}`
    const tas = parseNumber(row.tasKt)
    const burn = parseNumber(row.fuelBurnLH)
    if ('invalid' in tas || 'invalid' in burn) {
      errors.push(`${where} : valeur numérique invalide`)
    } else if (tas.value === undefined || burn.value === undefined) {
      errors.push(`${where} : vitesse et consommation obligatoires`)
    } else if (tas.value <= 0) {
      errors.push(`${where} : la vitesse doit être positive`)
    } else if (burn.value <= 0) {
      errors.push(`${where} : la consommation doit être positive`)
    } else if (isBlank(row.label)) {
      errors.push(`${where} : libellé obligatoire`)
    } else {
      regimes.push({ label: row.label.trim(), tasKt: tas.value, fuelBurnLH: burn.value })
    }
  })
  return regimes
}

/** A row the user added but never filled: ignored, like a blank regime row. */
const isBlankStation = (row: StationForm) => isBlank(row.name) && isBlank(row.armMm) && isBlank(row.capacityL)

function parseStations(rows: StationForm[], errors: string[]): AircraftWbStation[] {
  const stations: AircraftWbStation[] = []
  rows.forEach((row, index) => {
    if (isBlankStation(row)) return
    const where = `Station ${index + 1}`
    const arm = parseNumber(row.armMm)
    const capacity = parseNumber(row.capacityL)
    if ('invalid' in arm || 'invalid' in capacity) {
      errors.push(`${where} : valeur numérique invalide`)
    } else if (isBlank(row.name) || arm.value === undefined) {
      errors.push(`${where} : nom et bras obligatoires`)
    } else if (row.kind === 'fuel') {
      if (capacity.value === undefined) {
        errors.push(`${where} : capacité obligatoire pour une station carburant`)
      } else if (capacity.value <= 0) {
        errors.push(`${where} : la capacité doit être positive`)
      } else {
        stations.push({ name: row.name.trim(), armMm: arm.value, kind: 'fuel', capacityL: capacity.value })
      }
    } else {
      stations.push({ name: row.name.trim(), armMm: arm.value, kind: 'dry' })
    }
  })
  return stations
}

function isWbPoint(value: unknown): value is WbPoint {
  const p = value as Partial<Record<keyof WbPoint, unknown>> | null
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.weightKg === 'number' &&
    Number.isFinite(p.weightKg) &&
    typeof p.armMm === 'number' &&
    Number.isFinite(p.armMm)
  )
}

/** At least 3 valid points: the minimum to draw and to save an envelope. */
export function isEnvelope(value: unknown): value is WbPoint[] {
  return Array.isArray(value) && value.length >= 3 && value.every(isWbPoint)
}

/** Envelope text → points. undefined (with an error pushed) when invalid. */
function parseEnvelope(json: string, errors: string[]): WbPoint[] | undefined {
  if (isEmptyEnvelope(json)) {
    errors.push('Enveloppe obligatoire (au moins 3 points)')
    return undefined
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    errors.push('Enveloppe : JSON invalide')
    return undefined
  }
  if (!isEnvelope(parsed)) {
    errors.push('Enveloppe : au moins 3 points { weightKg, armMm } attendus')
    return undefined
  }
  return parsed
}

function isEmptyEnvelope(json: string): boolean {
  if (isBlank(json)) return true
  try {
    const parsed: unknown = JSON.parse(json)
    return Array.isArray(parsed) && parsed.length === 0
  } catch {
    return false
  }
}

function parseWb(form: AircraftForm, errors: string[]): AircraftWb | undefined {
  const allEmpty =
    isBlank(form.emptyWeightKg) &&
    isBlank(form.emptyArmMm) &&
    form.stations.every(isBlankStation) &&
    isEmptyEnvelope(form.envelopeJson)
  if (allEmpty) return undefined

  const weight = parseNumber(form.emptyWeightKg)
  const arm = parseNumber(form.emptyArmMm)
  if ('invalid' in weight || 'invalid' in arm) errors.push('Masse et bras à vide : valeur numérique invalide')
  else {
    if (weight.value === undefined) errors.push('Masse à vide obligatoire')
    else if (weight.value <= 0) errors.push('Masse à vide : doit être positive')
    if (arm.value === undefined) errors.push('Bras à vide obligatoire')
  }
  const stations = parseStations(form.stations, errors)
  const envelopePoints = parseEnvelope(form.envelopeJson, errors)
  if (weight.value === undefined || arm.value === undefined || envelopePoints === undefined) return undefined
  return { emptyWeightPoint: { weightKg: weight.value, armMm: arm.value }, envelopePoints, stations }
}

function parseTable(json: string, name: string, errors: string[]): PerformanceTable | undefined {
  if (isBlank(json)) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    errors.push(`${name} : JSON invalide`)
    return undefined
  }
  const { errors: tableErrors } = validatePerformanceTable(parsed)
  if (tableErrors.length > 0) {
    for (const error of tableErrors) errors.push(`${name} : ${error}`)
    return undefined
  }
  // The validation checks axes and dimensions; the guard checks that every value is a number.
  const probe = { id: '', registration: '', type: '', regimes: [], performance: { takeoff: parsed } }
  if (!isAircraft(probe)) {
    errors.push(`${name} : structure invalide (nombres attendus)`)
    return undefined
  }
  return parsed as PerformanceTable
}

export function formToAircraft(
  form: AircraftForm,
  options: { id: string; otherRegistrations: string[] },
): FormResult {
  const errors: string[] = []

  const registration = normalizeRegistration(form.registration)
  if (registration === '') errors.push('Immatriculation obligatoire')
  else if (options.otherRegistrations.some((other) => normalizeRegistration(other) === registration)) {
    errors.push('Immatriculation déjà utilisée par un autre avion')
  }

  const regimes = parseRegimes(form.regimes, errors)
  const wb = parseWb(form, errors)
  const takeoff = parseTable(form.takeoffJson, 'Table décollage', errors)
  const landing = parseTable(form.landingJson, 'Table atterrissage', errors)

  if (errors.length > 0) return { errors }

  const aircraft: Aircraft = { id: options.id, registration, type: form.type.trim(), regimes }
  if (wb) aircraft.wb = wb
  if (takeoff || landing) {
    aircraft.performance = {}
    if (takeoff) aircraft.performance.takeoff = takeoff
    if (landing) aircraft.performance.landing = landing
  }
  return { aircraft, errors: [] }
}


/** Sum of the fuel station capacities typed so far (live display; unreadable values count for 0). */
export function totalFuelCapacityL(stations: StationForm[]): number {
  return stations.reduce((sum, s) => {
    if (s.kind !== 'fuel') return sum
    const capacity = parseNumber(s.capacityL).value
    return sum + (capacity ?? 0)
  }, 0)
}

/** MTOM deduced from the envelope text (highest weight), undefined while it is unreadable. */
export function envelopeMtomKg(envelopeJson: string): number | undefined {
  try {
    const parsed: unknown = JSON.parse(envelopeJson)
    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every(isWbPoint)) return undefined
    return Math.max(...parsed.map((p) => p.weightKg))
  } catch {
    return undefined
  }
}

/** Live validation of a table text: blank is fine (absent table), otherwise JSON then axes/dimensions. */
export function validateTableText(json: string): { errors: string[]; warnings: string[] } {
  if (isBlank(json)) return { errors: [], warnings: [] }
  try {
    return validatePerformanceTable(JSON.parse(json))
  } catch {
    return { errors: ['JSON invalide'], warnings: [] }
  }
}
