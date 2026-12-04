import { isAircraft } from '@/lib/aircraft'
import type { Aircraft } from '@/types/aircraft'

export interface AircraftTemplate {
  key: string
  /** The aircraft type ("DR221"). */
  label: string
  aircraft: Omit<Aircraft, 'id' | 'registration'>
}

// Every resources/*.json is a candidate; files that are not aircraft (aerodromes.json) are skipped.
const modules = import.meta.glob<unknown>('../../../resources/*.json', { eager: true, import: 'default' })

export const TEMPLATES: AircraftTemplate[] = Object.entries(modules).flatMap(([path, content]) => {
  // Templates carry no id nor registration: add placeholders only to reuse the structural guard.
  const candidate = { id: '', registration: '', ...(content as object) }
  if (!isAircraft(candidate)) return []
  const key = path.split('/').pop()!.replace(/\.json$/, '')
  const aircraft = content as AircraftTemplate['aircraft']
  return [{ key, label: aircraft.type, aircraft }]
})

/** A new aircraft (fresh id, empty registration) copied from a template. */
export function createFromTemplate(key: string): Aircraft | undefined {
  const template = TEMPLATES.find((t) => t.key === key)
  if (!template) return undefined
  // structuredClone: the form edits its own copy, never the shared module data.
  return { ...structuredClone(template.aircraft), id: crypto.randomUUID(), registration: '' }
}
