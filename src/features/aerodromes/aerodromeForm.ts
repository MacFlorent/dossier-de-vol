// Form model of the aerodrome editor. Numeric fields are kept as text ('' = absent);
// formToAerodrome is the single place where text becomes a typed Aerodrome, or a list of
// French error messages. Frequencies are not edited here: they come from `base`.
import { normalizeIcao } from '@/lib/aerodrome'
import { isBlank, parseNumber } from '@/features/aircraft/aircraftForm'
import { AerodromeFactory } from '@/types/aerodrome'
import type { Aerodrome, GeoPosition, Runway } from '@/types/aerodrome'

export interface RunwayForm {
  ident: string
  headingMagDeg: string
  lengthFt: string
  surface: 'hard' | 'grass'
  todaM: string
  ldaM: string
}

export interface AerodromeForm {
  icao: string
  name: string
  latDeg: string
  lonDeg: string
  elevationFt: string
  runways: RunwayForm[]
}

export type AerodromeFormResult =
  | { aerodrome: Aerodrome; errors: [] }
  | { aerodrome?: undefined; errors: string[] }

export function emptyAerodromeForm(icao = ''): AerodromeForm {
  return { icao: normalizeIcao(icao), name: '', latDeg: '', lonDeg: '', elevationFt: '', runways: [] }
}

const text = (value: number | undefined): string => (value === undefined ? '' : String(value))

export function aerodromeToForm(a: Aerodrome): AerodromeForm {
  return {
    icao: a.icao,
    name: a.name,
    latDeg: text(a.position?.latDeg),
    lonDeg: text(a.position?.lonDeg),
    elevationFt: text(a.elevationFt),
    runways: a.runways.map((r) => ({
      ident: r.ident,
      headingMagDeg: String(r.headingMagDeg),
      lengthFt: text(r.lengthFt),
      surface: r.surface,
      todaM: text(r.todaM),
      ldaM: text(r.ldaM),
    })),
  }
}

function parsePosition(form: AerodromeForm, errors: string[]): GeoPosition | undefined {
  if (isBlank(form.latDeg) && isBlank(form.lonDeg)) return undefined
  const lat = parseNumber(form.latDeg)
  const lon = parseNumber(form.lonDeg)
  if ('invalid' in lat || 'invalid' in lon) {
    errors.push('Position : valeur numérique invalide')
  } else if (lat.value === undefined || lon.value === undefined) {
    errors.push('Position : latitude et longitude obligatoires ensemble')
  } else if (lat.value < -90 || lat.value > 90) {
    errors.push('Position : la latitude doit être comprise entre -90 et 90')
  } else if (lon.value < -180 || lon.value > 180) {
    errors.push('Position : la longitude doit être comprise entre -180 et 180')
  } else {
    return { latDeg: lat.value, lonDeg: lon.value }
  }
  return undefined
}

const isBlankRunway = (row: RunwayForm) =>
  isBlank(row.ident) && isBlank(row.headingMagDeg) && isBlank(row.lengthFt) && isBlank(row.todaM) && isBlank(row.ldaM)

function parseRunways(rows: RunwayForm[], errors: string[]): Runway[] {
  const runways: Runway[] = []
  rows.forEach((row, index) => {
    if (isBlankRunway(row)) return
    const where = `Piste ${index + 1}`
    const heading = parseNumber(row.headingMagDeg)
    const optional = [
      { label: 'la longueur', parsed: parseNumber(row.lengthFt) },
      { label: 'la TODA', parsed: parseNumber(row.todaM) },
      { label: 'la LDA', parsed: parseNumber(row.ldaM) },
    ]
    if ('invalid' in heading || optional.some((o) => 'invalid' in o.parsed)) {
      errors.push(`${where} : valeur numérique invalide`)
      return
    }
    if (isBlank(row.ident) || heading.value === undefined) {
      errors.push(`${where} : identifiant et QFU obligatoires`)
      return
    }
    if (heading.value < 0 || heading.value > 360) {
      errors.push(`${where} : le QFU doit être compris entre 0 et 360`)
      return
    }
    const nonPositive = optional.find((o) => o.parsed.value !== undefined && o.parsed.value <= 0)
    if (nonPositive) {
      errors.push(`${where} : ${nonPositive.label} doit être positive`)
      return
    }
    const [length, toda, lda] = optional.map((o) => o.parsed.value)
    const runway: Runway = { ident: row.ident.trim(), headingMagDeg: heading.value, surface: row.surface }
    if (length !== undefined) runway.lengthFt = length
    if (toda !== undefined) runway.todaM = toda
    if (lda !== undefined) runway.ldaM = lda
    runways.push(runway)
  })
  return runways
}

export function formToAerodrome(form: AerodromeForm, base: Aerodrome | undefined, now: Date): AerodromeFormResult {
  const errors: string[] = []

  const icao = normalizeIcao(form.icao)
  if (icao === '') errors.push('Code OACI obligatoire')
  if (isBlank(form.name)) errors.push('Nom obligatoire')

  const position = parsePosition(form, errors)
  const elevation = parseNumber(form.elevationFt)
  if ('invalid' in elevation) errors.push('Altitude : valeur numérique invalide')
  const runways = parseRunways(form.runways, errors)

  if (errors.length > 0) return { errors }

  const aerodrome = AerodromeFactory.fromObject({
    icao,
    name: form.name.trim(),
    runways,
    frequencies: base?.frequencies ?? [],
    updatedAt: now.toISOString(),
    ...(position && { position }),
    ...(elevation.value !== undefined && { elevationFt: elevation.value }),
  })
  return { aerodrome, errors: [] }
}
