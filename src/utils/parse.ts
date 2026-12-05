// Text parsing helpers shared by the form models (aircraft, aerodromes).

export type Parsed = { value: number } | { value?: undefined; invalid?: true }

/** '' or spaces: absent. Decimal comma accepted. Anything else non numeric: invalid. */
export function parseNumber(text: string): Parsed {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return {}
  const value = Number(trimmed)
  return Number.isFinite(value) ? { value } : { invalid: true }
}

export const isBlank = (text: string) => text.trim() === ''
